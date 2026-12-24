// US-024 AC-2, AC-4, AC-5: run a selected Typst executable without a shell,
// and refuse package registry traffic through a job-owned loopback endpoint.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import type {Socket} from 'node:net';
// These timers belong to a Node child, independent of any Obsidian window.
import {clearTimeout as stopTimer, setTimeout as startTimer} from 'node:timers';
import {STRINGS} from '../strings';

export interface NativeCommand {
  executable: string;
  args: readonly string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
  timeoutMs: number;
}

export type NativeExecute = (command: NativeCommand) => Promise<{
  code: number;
  stdout: string;
  stderr: string;
}>;

export interface OfflineProxy {
  url: string;
  close(): Promise<void>;
}

const MAX_OUTPUT = 64 * 1024 * 1024;
const KILL_GRACE_MS = 2000;

/** US-024 AC-4: finish only after close, even on cancellation or timeout. */
export const executeNativeTypst: NativeExecute = async (command) => {
  command.signal.throwIfAborted();
  const child = spawn(command.executable, command.args, {
    cwd: command.cwd,
    env: command.env,
    shell: false,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let total = 0;
    let failure: Error | undefined;
    let escalation: ReturnType<typeof startTimer> | undefined;
    const stop = (error: Error) => {
      if (failure !== undefined) return;
      failure = error;
      child.kill();
      escalation = startTimer(() => child.kill('SIGKILL'), KILL_GRACE_MS);
    };
    const abort = () => stop(new Error(STRINGS.nativeTypst.cancelled));
    const timer = startTimer(
      () => stop(new Error(STRINGS.nativeTypst.timeout(command.timeoutMs))),
      command.timeoutMs,
    );
    const collect = (target: Buffer[], chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > MAX_OUTPUT) {
        stop(new Error(STRINGS.nativeTypst.outputLimit));
        return;
      }
      target.push(chunk);
    };
    child.stdout.on('data', (chunk: Buffer) => collect(stdout, chunk));
    child.stderr.on('data', (chunk: Buffer) => collect(stderr, chunk));
    child.on('error', (error) => {
      failure ??= error;
    });
    child.once('close', (code, signal) => {
      stopTimer(timer);
      stopTimer(escalation);
      command.signal.removeEventListener('abort', abort);
      const diagnostics = Buffer.concat(stderr).toString('utf8');
      if (failure !== undefined || code === null) {
        const error =
          failure ?? new Error(STRINGS.nativeTypst.terminated(signal));
        reject(
          diagnostics.trim() === ''
            ? error
            : new Error(`${error.message}\n${diagnostics.trim()}`, {
                cause: error,
              }),
        );
        return;
      }
      resolve({
        code,
        stdout: Buffer.concat(stdout).toString('utf8'),
        stderr: diagnostics,
      });
    });
    command.signal.addEventListener('abort', abort, {once: true});
    if (command.signal.aborted) abort();
  });
};

/** US-024 AC-5: refuse every request without forwarding it or opening a tunnel. */
export function bindRejectingTypstProxy(
  onRefusal?: (target: string) => void,
): Promise<OfflineProxy> {
  const sockets = new Set<Socket>();
  const server = createServer((request, response) => {
    onRefusal?.(request.url ?? '');
    response.writeHead(403, {Connection: 'close'});
    response.end();
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });
  server.on('connect', (request, socket) => {
    onRefusal?.(request.url ?? '');
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (address === null || typeof address === 'string') {
        server.close();
        reject(new Error(STRINGS.nativeTypst.bindFailed));
        return;
      }
      let closing: Promise<void> | undefined;
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () =>
          (closing ??= new Promise((done, fail) => {
            server.close((error) =>
              error === undefined ? done() : fail(error),
            );
            for (const socket of sockets) socket.destroy();
          })),
      });
    });
  });
}

/** US-024 AC-4/5: keep system process essentials, remove Typst and proxy overrides. */
export function nativeTypstEnvironment(
  base: NodeJS.ProcessEnv,
  proxy?: string,
): NodeJS.ProcessEnv {
  const environment = Object.fromEntries(
    Object.entries(base).filter(
      ([key]) => !/^(?:typst_|(?:https?|all|no)_proxy$)/i.test(key),
    ),
  );
  if (proxy === undefined) return environment;
  return {
    ...environment,
    HTTP_PROXY: proxy,
    HTTPS_PROXY: proxy,
    ALL_PROXY: proxy,
    http_proxy: proxy,
    https_proxy: proxy,
    all_proxy: proxy,
    NO_PROXY: '',
    no_proxy: '',
  };
}
