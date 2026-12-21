// RPG Publisher US-021 (#49, #101, first step) AC-10 — G3 follow-up
// (2026-12-21), F10: what the shell does with the facts of a compile
// (SCAR-031, SCAR-046). The preview controller counts the warnings of a
// compile after it ran, from the facts the compiler read (not from the count
// before it): `marginaliaSmall` today (untested until now) and the new fact of
// the shrunk picture; and `plugin/main.ts` passes each fact from the worker's
// result into `PreviewCompile`, a decision that no behaviour test reaches, so
// a text check reads it (SCAR-023: the whole statement, any whitespace).
//
// The new fact is assumed to be `marginaliaPicture`, one value per page with
// the declaration's `line` and the `lines` that fit on that page (0 where no
// room is left); the controller counts one warning per declaration, as for
// `marginaliaSmall`. The tests fix those two names; the code may rename them
// and then these tests (the interface is not in AC-10). Red until #101 is
// implemented; the controls (named so) pass today. Invented text only.
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  createPreviewController,
  type CompileJob,
  type PreparedPreview,
  type PreviewCompile,
} from '../../src/plugin/preview/controller';

const REQUEST = {file: 'Rules.typ', source: '= Title', files: {}, fonts: []};
const PREPARED = 2;
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

/** The warnings the controller shows after one compile that returned `facts`. */
async function warningsAfter(facts: Partial<PreviewCompile>): Promise<number> {
  const prepared: PreparedPreview = {
    ok: true,
    request: REQUEST,
    warnings: PREPARED,
  };
  const job: CompileJob = {
    cancel: () => undefined,
    result: Promise.resolve({
      ok: true,
      pageCount: 3,
      pageSize: {width: 148, height: 210},
      document: 'doc',
      ...facts,
    } as PreviewCompile),
  };
  const controller = createPreviewController({
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) =>
      clearTimeout(handle as ReturnType<typeof setTimeout>),
    prepare: async () => prepared,
    compile: () => job,
    onState: () => undefined,
  });
  try {
    controller.setNote('Book/Rules.md');
    await flush();
    await flush();
    expect(controller.state.status).toBe('ready');
    const {warnings} = controller.state;
    if (warnings === null) throw new Error('no warning count');
    return warnings;
  } finally {
    controller.dispose();
  }
}

describe('RPG Publisher US-021 AC-10 (F10) the preview counts the facts of its compile', () => {
  it('AC-10 control (F10): with no facts the count is the one of the preparation', async () => {
    expect(await warningsAfter({})).toBe(PREPARED);
  });

  it('AC-10 control (F10): the rows shrunk below 6 pt count once per declaration (`marginaliaSmall`, untested until G3)', async () => {
    const facts = {
      marginaliaSmall: [
        {line: 3, pt: 4.2},
        {line: 3, pt: 5.1},
        {line: 9, pt: 5.9},
      ],
    };
    expect(await warningsAfter(facts)).toBe(PREPARED + 2);
    expect(await warningsAfter({marginaliaSmall: []})).toBe(PREPARED);
  });

  it('AC-10 (F10): the pictures that were shrunk count once per declaration, from the facts of the compile', async () => {
    const marginaliaPicture = [
      {line: 3, lines: 2.8},
      {line: 3, lines: 2.7},
      {line: 9, lines: 2.8},
    ];
    expect(await warningsAfter({marginaliaPicture} as never)).toBe(
      PREPARED + 2,
    );
  });

  it('AC-10 (F10): a declaration with no room at all counts as well, and the two facts count side by side', async () => {
    expect(
      await warningsAfter({
        marginaliaPicture: [{line: 3, lines: 0}],
        marginaliaSmall: [{line: 3, pt: 4.2}],
      } as never),
    ).toBe(PREPARED + 2);
  });

  it('AC-10 control (F10): no fact of the picture, no warning for it', async () => {
    expect(await warningsAfter({marginaliaPicture: []} as never)).toBe(
      PREPARED,
    );
  });
});

/** `text` with every whitespace and trailing comma removed, to compare statements. */
const squash = (text: string): string =>
  text.replace(/\s+/g, '').replace(/,(?=[)}\]])/g, '');

describe('RPG Publisher US-021 AC-10 (F10, SCAR-031) main.ts hands each fact from the compile to the preview', () => {
  const main = squash(readFileSync('src/plugin/main.ts', 'utf8'));
  const passes = (name: string): string =>
    squash(
      `...(vector.${name} === undefined ? {} : {${name}: vector.${name}})`,
    );

  it('AC-10 control (F10): `marginaliaSmall` is passed from the worker’s result into PreviewCompile', () => {
    expect(main).toContain(passes('marginaliaSmall'));
  });

  it('AC-10 (F10): `marginaliaPicture` is passed the same way', () => {
    expect(main).toContain(passes('marginaliaPicture'));
  });
});
