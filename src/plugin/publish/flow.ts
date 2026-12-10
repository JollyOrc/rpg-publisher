// US-005 AC-1, AC-2, AC-4; US-006 steps 1–8, AC-4, AC-10, AC-11 (#6): one
// Publish Game from a game note — read and check (refuse before asking), the
// replace question (asked about what exists now, checked again after the
// answer: SCAR-016), the run with progress and cancel, the notice. Every I/O
// is handed in, so the integration test runs this very flow in Node;
// `command.ts` binds it to Obsidian. The only setting it may write is
// `publish.confirmReplace` (AC-4, AC-10).
import {readGameNote, type GameNoteEnv} from '../../core/publish/game-note';
import {planRelease, type Plan} from '../../core/publish/plan';
import {
  replaceQuestion,
  runPublish,
  type Disk,
  type Existing,
  type Parts,
  type Question,
  type RunResult,
} from '../../core/publish/run';
import {
  readPublishSettings,
  type PublishSettings,
} from '../../core/publish/settings';
import {
  busyReason,
  progressView,
  type Activity,
} from '../../core/publish/wiring';
import type {Answer} from './modals';

/** What one publish needs from the plugin. */
export interface FlowDeps {
  /** What runs now besides this flow (the parts' own runs). */
  activity(): Omit<Activity, 'publishing'>;
  /** The game note's text, read from the file now (US-005 AC-1). */
  readText(notePath: string): Promise<string>;
  /** The environment of the game-note checks, read now. */
  env(notePath: string, settings: PublishSettings): GameNoteEnv;
  /** The raw `publish` value of data.json. */
  loadPublish(): Promise<unknown>;
  savePublish(value: unknown): Promise<void>;
  /** What the plan would replace, as it is now. */
  existing(plan: Plan): Promise<Existing>;
  ask(question: Question): Promise<Answer>;
  parts: Parts;
  disk(plan: Plan): Disk;
  /** Opens the progress; `cancel` is the tab's Cancel. */
  progress(cancel: () => void): {
    show(view: ReturnType<typeof progressView>, running: boolean): void;
  };
  notice(text: string): void;
}

export type FlowEnd =
  | {kind: 'busy'; reason: string}
  | {kind: 'refused'; errors: string[]}
  | {kind: 'cancelled'}
  | {kind: 'published'; result: RunResult};

/** The refusal notice: every problem, one per line, in field order (US-005 AC-2). */
export const refusalNotice = (errors: readonly string[]): string =>
  ['❌ Cannot publish:', ...errors].join('\n');

const sameLines = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((line, i) => line === b[i]);

/** US-006 AC-11: one flow at a time, process-wide for this plugin. */
export function createPublisher(deps: FlowDeps): {
  publish(notePath: string): Promise<FlowEnd>;
  running(): boolean;
} {
  let publishing = false;

  const busy = (): string | null =>
    busyReason({publishing, ...deps.activity()});

  async function publish(notePath: string): Promise<FlowEnd> {
    const first = busy();
    if (first !== null) {
      deps.notice(first);
      return {kind: 'busy', reason: first};
    }
    publishing = true;
    try {
      // Step 1: read and check; nothing is asked or written before.
      const raw = await deps.loadPublish();
      let settings = readPublishSettings(raw);
      const text = await deps.readText(notePath);
      const read = readGameNote(text, deps.env(notePath, settings));
      if (!read.ok) {
        deps.notice(refusalNotice(read.errors));
        return {kind: 'refused', errors: read.errors};
      }
      const planned = planRelease(read.game, settings);
      if (!planned.ok) {
        deps.notice(refusalNotice(planned.errors));
        return {kind: 'refused', errors: planned.errors};
      }
      const plan = planned.plan;

      // Step 2: the question about what exists now; asked again when that
      // changed while it was open (SCAR-016).
      let existing = await deps.existing(plan);
      let asked: string[] | null = null;
      for (;;) {
        const question = replaceQuestion(
          plan,
          existing,
          settings.confirmReplace,
        );
        if (question === null) break;
        if (asked !== null && sameLines(question.lines, asked)) break;
        const answer = await deps.ask(question);
        if (answer === 'cancel') return {kind: 'cancelled'};
        if (answer === 'publish-dont-ask') {
          const current = await deps.loadPublish();
          const base =
            typeof current === 'object' &&
            current !== null &&
            !Array.isArray(current)
              ? (current as Record<string, unknown>)
              : {};
          await deps.savePublish({...base, confirmReplace: false});
          settings = {...settings, confirmReplace: false};
        }
        asked = question.lines;
        existing = await deps.existing(plan);
      }
      // A part may have started a run while the question was open.
      const late = busyReason({publishing: false, ...deps.activity()});
      if (late !== null) {
        deps.notice(late);
        return {kind: 'busy', reason: late};
      }

      // Steps 3–8 with progress and cancel (AC-11).
      const label = `${plan.title} ${plan.version}`;
      let cancelled = false;
      const lines: string[] = [];
      const tab = deps.progress(() => void (cancelled = true));
      const show = (running: boolean) =>
        tab.show(progressView(label, lines, running), running);
      show(true);
      const result = await runPublish(
        plan,
        {compileStart: read.game.compileStart, existing},
        deps.parts,
        deps.disk(plan),
        {
          progress: (line) => {
            lines.push(line);
            show(true);
          },
          cancelled: () => cancelled,
        },
      );
      show(false);
      deps.notice(result.notice);
      return {kind: 'published', result};
    } finally {
      publishing = false;
    }
  }

  return {publish, running: () => publishing};
}
