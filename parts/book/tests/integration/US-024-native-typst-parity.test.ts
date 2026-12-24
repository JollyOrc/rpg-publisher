// US-024 (#120) AC-3, AC-5, AC-6: synthetic Book PDF and source controls
// against the pinned native Typst. No real vault data or absolute tool path.
import {execFile, spawnSync} from 'node:child_process';
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {promisify} from 'node:util';
import {afterEach, describe, expect, it} from 'vitest';
import {openPdf} from '../../src/core/pdf/reader';
import {pageObjects, pageRuns} from '../../src/core/pdf/text';
import {createNativeBookCompiler} from '../../src/plugin/compiler/native-book';
import {
  bindRejectingTypstProxy,
  executeNativeTypst,
} from '../../src/plugin/compiler/native-process';
import {publishExportRun} from '../../src/plugin/publish-export';
import {createExportLock} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {png} from '../support/images';

const exec = promisify(execFile);
const tool = 'typst';
const version = spawnSync(tool, ['--version'], {
  encoding: 'utf8',
  timeout: 5000,
});
const pinnedTypst =
  version.status === 0 && /^typst 0\.14\.2(?:\s|$)/.test(version.stdout.trim());
it.runIf(process.env.RPGP_REQUIRE_NATIVE_TYPST === '1')(
  'AC-6: the native validation job has the pinned Typst on PATH',
  () => {
    expect(pinnedTypst, version.stderr || version.stdout).toBe(true);
  },
);
const nativeOnly = describe.skipIf(!pinnedTypst);
const roots: string[] = [];
const source = [
  '#import "template.typ": lantern',
  '#set text(font: "Libertinus Serif")',
  '#set page(width: 100mm, height: 110mm, margin: 10mm)',
  '= Coast Watch <coast>',
  '#lantern#footnote[Check the harbour ledger.]',
  '== Signal Tower <tower>',
  '#image("assets/Tower & tide.png", width: 20mm)',
  '#pagebreak()',
  '= Harbour ledger',
  'The watch changes at dawn.',
  '',
].join('\n');
const template = '#let lantern = [The lantern stays lit.]\n';
const bookName = 'Élan & coast';
const mapFile = 'assets/Tower & tide.png';
const map = png(23, 17);
const fontPath = resolve('assets/fonts/LibertinusSerif-Regular.otf');

async function privateRoot() {
  const root = await mkdtemp(join(tmpdir(), 'rpgp-120 parity Élan & coast-'));
  roots.push(root);
  return root;
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((path) => rm(path, {recursive: true, force: true})),
  );
});

function verifyPdf(bytes: Uint8Array, facing: boolean) {
  const pdf = openPdf(bytes);
  const pages = pageRuns(pdf).map((runs) =>
    runs
      .flatMap((run) => run.items)
      .map((item) => ('ch' in item ? item.ch : ''))
      .join('')
      .replace(/\s/g, ''),
  );
  expect(pages).toHaveLength(2);
  expect(pages[0]).toContain('Thelanternstayslit.');
  expect(pages[0]).toContain('Checktheharbourledger.');
  expect(pages[1]).toContain('Thewatchchangesatdawn.');
  const pageIds = pageObjects(pdf);
  const object = (name: string) => {
    const id = [...pdf.index.keys()].find((id) =>
      pdf.object(id).includes(`/Title (${name})`),
    );
    expect(id, name).toBeDefined();
    return {id: id!, text: pdf.object(id!)};
  };
  const coast = object('Coast Watch');
  const tower = object('Signal Tower');
  const ledger = object('Harbour ledger');
  expect(pdf.text).toMatch(/\/Outlines\s+\d+\s+0\s+R/);
  expect(tower.text).toContain(`/Parent ${coast.id} 0 R`);
  for (const [bookmark, page] of [
    [coast, pageIds[0]],
    [tower, pageIds[0]],
    [ledger, pageIds[1]],
  ] as const) {
    const dest = /\/Dest\s+(\d+)\s+0\s+R/.exec(bookmark.text);
    expect(dest).not.toBeNull();
    expect(pdf.object(Number(dest?.[1]))).toMatch(
      new RegExp(`\\[\\s*${page}\\s+0\\s+R\\s+/XYZ`),
    );
  }
  expect(pdf.text).toMatch(/\/Subtype\s*\/Image[\s\S]{0,250}\/Width\s+23\b/);
  if (facing) expect(pdf.text).toMatch(/\/PageLayout\s*\/TwoPageRight/);
}

/** Resolve the pinned fixture executable on PATH without going through a shell. */
async function findNativeTypst(): Promise<string> {
  const findTool = process.platform === 'win32' ? 'where.exe' : 'which';
  const detected = await exec(findTool, [tool], {timeout: 5000});
  const executable = detected.stdout.trim().split(/\r?\n/)[0];
  if (!executable) throw new Error('Pinned Typst path is absent');
  return executable;
}

async function stageBook(root: string) {
  await mkdir(join(root, 'assets'));
  await writeFile(join(root, mapFile), map);
  await writeFile(join(root, 'template.typ'), template);
  const document = join(root, bookName + '.typ');
  await writeFile(document, source);
  return document;
}

nativeOnly('US-024 native evidence (requires Typst 0.14.2 on PATH)', () => {
  it('AC-3/6 control: the native CLI renders the synthetic PDF text, map, outline and page break', async () => {
    const root = await privateRoot();
    const document = await stageBook(root);
    const target = join(root, bookName + '.pdf');
    await exec(
      tool,
      [
        'compile',
        '--root',
        root,
        '--ignore-system-fonts',
        '--ignore-embedded-fonts',
        '--font-path',
        resolve('assets/fonts'),
        document,
        target,
      ],
      {timeout: 10_000},
    );
    verifyPdf(await readFile(target), false);
  }, 20_000);

  it('AC-5 control: both CLI commands send literal and computed package misses only to a rejecting local proxy', async () => {
    const root = await privateRoot();
    const document = await stageBook(root);
    const localPackages = join(root, 'packages');
    const cache = join(root, 'cache');
    await mkdir(localPackages);
    await mkdir(cache);
    const seen: string[] = [];
    const server = createServer();
    server.on('connect', (request, socket) => {
      seen.push(request.url ?? '');
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    });
    const port = await new Promise<number>((resolvePort, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        const address = server.address();
        if (typeof address !== 'object' || address === null) {
          reject(new Error('No loopback port'));
          return;
        }
        resolvePort(address.port);
      });
    });
    try {
      const url = `http://127.0.0.1:${port}`;
      const env = Object.fromEntries(
        Object.entries(process.env).filter(
          ([name]) => !name.toLowerCase().endsWith('_proxy'),
        ),
      );
      Object.assign(env, {
        HTTP_PROXY: url,
        HTTPS_PROXY: url,
        http_proxy: url,
        https_proxy: url,
        NO_PROXY: '',
        no_proxy: '',
      });
      const fixtures = [
        '#import "@preview/lantern-probe:0.0.1"\n',
        '#let package = "@preview/" + "lantern-probe:0.0.1"\n#import package\n',
      ];
      for (const verb of ['compile', 'query']) {
        const command = [
          verb,
          '--root',
          root,
          '--package-path',
          localPackages,
          '--package-cache-path',
          cache,
          document,
          verb === 'compile' ? join(root, 'probe.pdf') : 'metadata',
        ];
        await writeFile(document, 'Local content\n#metadata(12) <probe>');
        await exec(tool, command, {env, timeout: 5000});
        for (const fixture of fixtures) {
          await writeFile(document, fixture);
          await expect(
            exec(tool, command, {env, timeout: 5000}),
          ).rejects.toMatchObject({
            code: 1,
            stderr: expect.stringContaining('lantern-probe'),
          });
        }
      }
      expect(seen).toEqual(
        Array.from({length: 4}, () => 'packages.typst.org:443'),
      );
      expect(await readdir(cache)).toEqual([]);
    } finally {
      await new Promise<void>((done, reject) =>
        server.close((error) => (error ? reject(error) : done())),
      );
    }
  }, 30_000);

  it('AC-3/6: the native backend runs through the Publish Game Book runner and keeps final source and PDF', async () => {
    const root = await privateRoot();
    const workRoot = join(root, 'staging');
    const exportDir = join(root, 'release');
    await mkdir(workRoot);
    const executable = await findNativeTypst();
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot,
    });
    const run = publishExportRun({
      compiler,
      bundledFonts: async () => [await readFile(fontPath)],
      lock: createExportLock(),
    });
    const result = await run(
      {
        noteName: bookName,
        exportDir,
        typ: source,
        lineMap: [],
        source: {path: 'Export/Élan & coast.md', inVault: true},
        warnings: [],
        uses: [{from: 'Maps/Tower & tide.png', to: mapFile}],
        readAsset: async () => map,
        fonts: [],
        template,
        settings: DEFAULT_WARNING_SETTINGS,
        facingPages: true,
        maxWordGap: 0,
      },
      () => undefined,
    );
    expect(result.status).toBe('exported');
    verifyPdf(await readFile(join(exportDir, bookName + '.pdf')), true);
    expect(await readFile(join(exportDir, bookName + '.typ'), 'utf8')).toBe(
      '#set document(date: none)\n' + source,
    );
    expect(await readFile(join(exportDir, 'template.typ'), 'utf8')).toBe(
      template,
    );
    expect(new Uint8Array(await readFile(join(exportDir, mapFile)))).toEqual(
      map,
    );
    expect(await readdir(workRoot)).toEqual([]);
  }, 30_000);

  it.each([
    ['compile', '#import "@preview/lantern-probe:0.0.1"'],
    [
      'compile',
      '#let package = "@preview/" + "lantern-probe:0.0.1"; import package',
    ],
    ['query', '#import "@preview/lantern-probe:0.0.1"'],
    [
      'query',
      '#let package = "@preview/" + "lantern-probe:0.0.1"; import package',
    ],
  ])(
    '#121: real %s refuses a package miss at the adapter-owned sink',
    async (verb, statement) => {
      const root = await privateRoot();
      const executable = await findNativeTypst();
      const notices: string[] = [];
      const commands: string[] = [];
      const fonts = [await readFile(fontPath)];
      const compiler = createNativeBookCompiler({
        executable,
        version: '0.14.2',
        workRoot: root,
        environment: {
          ...process.env,
          HTTPS_PROXY: 'http://example.invalid:9',
          https_proxy: 'http://example.invalid:9',
          NO_PROXY: '*',
          no_proxy: '*',
        },
        bindOffline: () =>
          bindRejectingTypstProxy((target) => notices.push(target)),
        async execute(command) {
          const [phase, ...rest] = command.args;
          commands.push(phase!);
          // Keep the source staged once. This test-only input triggers evaluation
          // of the missing import in exactly one CLI phase, including query.
          const result = await executeNativeTypst({
            ...command,
            args: [phase!, '--input', `phase=${phase}`, ...rest],
          });
          const cacheIndex = command.args.indexOf('--package-cache-path');
          const localIndex = command.args.indexOf('--package-path');
          expect(await readdir(command.args[cacheIndex + 1]!)).toEqual([]);
          expect(await readdir(command.args[localIndex + 1]!)).toEqual([]);
          return result;
        },
      });
      const typ = `#if sys.inputs.at("phase") == "${verb}" { ${statement.replace(/^#/, '')} }\nLocal content\n#metadata(12) <probe>`;
      const result = await compiler.compile({
        file: 'Package probe.typ',
        source: typ,
        files: {},
        fonts,
      });
      expect(result).toMatchObject({
        ok: false,
        kind: 'typst',
        error: expect.stringMatching(
          verb === 'compile'
            ? /compile.*lantern-probe/
            : /query.*lantern-probe/,
        ),
      });
      expect(notices).toEqual(['packages.typst.org:443']);
      expect(commands).toEqual(
        verb === 'compile' ? ['compile'] : ['compile', 'query'],
      );
      expect(await readdir(root)).toEqual([]);
    },
    15_000,
  );
});
