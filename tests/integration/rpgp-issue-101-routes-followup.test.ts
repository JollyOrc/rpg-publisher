// RPG Publisher US-021 (#49, #101, first step) AC-10 — G3 follow-up
// (2026-12-21), F9 and SCAR-037: Publish Game with the presets and the
// Defaults the messages of MARGINALIA_PICTURE_SHRUNK come from, pinned by
// their whole text (the owner's Q1 and Q4 of 2026-12-21): where the lines
// value came from, `page.marginaliaPictureLines of preset "<name>"`,
// `page.marginaliaPictureLines in the Defaults` or `built-in 2`, for the
// message of a picture that was shrunk and for the no-room message, over the
// chain preset › Defaults › built-in with non-default values.
//
// Three publishes of the invented Lantern Coast book (each its own temporary
// folder, SCAR-047):
// - A, no Defaults: the A4 preset has a 13 mm bottom margin and sets nothing
//   (built-in 2 lines: D = 16.98 pt, 1.9 lines fit); the A5 preset has a
//   bottom margin of 0 and a body of 1 pt (D = 0.59 pt, under 1 pt: no room);
// - B, Defaults `marginaliaPictureLines: 3`: the same two presets;
// - C, Defaults 5 lines: the A5 preset sets 2 lines itself at the margin of 0
//   and the 1 pt body (no room; the preset beats the Defaults), the A4 preset
//   sets 3 lines at 30 mm (they fit: no warning, the Defaults' 5 are not used).
// Red until #101 is implemented; the controls (named so) pass today. Invented
// text only (SCAR-035); limits from the G3 measurement (SCAR-030).
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {
  linesThatFit,
  noRoomText,
  reportRows,
  roomD,
  shrunkText,
  type Source,
} from '../../parts/book/tests/support/rpgp-issue-101-measures';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {
  PICTURE,
  START,
  chapters,
  pictureBytes,
} from '../support/decorated-book';
import {DATA, publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

/**
 * The limit of the `beforeAll` of three publishes, in ms (SCAR-030): measured
 * 2026-12-21, this file and the routes file together (five publishes) 6.2 s
 * on a quiet machine, and 62 s for the three publishes of this file with the
 * machine busy (load average 10 on 8 cores); the limit is 3.9 times the
 * slower time.
 */
const PUBLISH_LIMIT = 240_000;

const A5 = 'A5 Lantern Print';
const A4 = 'A4 Lantern Screen';

interface Variant {
  bottom: number;
  /** The body size in pt, when not the preset's default. */
  body?: number;
  /** `page.marginaliaPictureLines` set by the preset. */
  lines?: number;
}
const presetText = (facing: boolean, v: Variant): string =>
  [
    '---',
    'schemaVersion: 1',
    'page:',
    `  trimSize: ${facing ? 'A5' : 'A4'}`,
    `  facingPages: ${facing}`,
    // Bleed adds to the bottom margin in Typst. Keep the no-room case at 0 mm.
    `  bleed: ${facing && v.bottom !== 0 ? 3 : 0}`,
    '  slug: 0',
    '  gutter: 0',
    '  folios: true',
    '  runningHeader: false',
    `  margins: {top: 18, bottom: ${v.bottom}, inside: 20, outside: 18}`,
    // At a 1 pt body the whole book is one page: each chapter gets its own.
    ...(v.body === undefined ? [] : ['  breakBefore: {h1: page}']),
    ...(v.lines === undefined ? [] : [`  marginaliaPictureLines: ${v.lines}`]),
    ...(v.body === undefined
      ? []
      : ['fonts:', '  body:', `    size: ${v.body}`]),
    'entries:',
    '  statblock:',
    '    stats: [{key: might, label: Might}, {key: wits, label: Wits}]',
    '---',
    '',
  ].join('\n');

interface Output {
  pdf: Uint8Array;
  warnings: string;
}

/** Publishes the book with the two presets; `defaults` go to the Book part's data. */
async function publish(
  variants: Record<string, Variant>,
  defaults: Record<string, unknown> | null,
): Promise<Record<string, Output>> {
  const book = DATA.book as Record<string, unknown>;
  if (defaults === null) delete book['defaults'];
  else book['defaults'] = defaults;
  const rig = await publishRig({
    prepareVault: (root) => {
      for (const [name, text] of Object.entries({
        'Lantern Coast Book': START,
        ...chapters(true),
      }))
        writeFileSync(join(root, `${name}.md`), text);
      writeFileSync(join(root, PICTURE), pictureBytes());
      for (const [preset, v] of Object.entries(variants))
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          presetText(preset === A5, v),
        );
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    return Object.fromEntries(
      Object.keys(variants).map((preset) => {
        const folder = join(rig.release, '_build', 'book', preset);
        const report = join(folder, 'export-warnings.md');
        return [
          preset,
          {
            pdf: new Uint8Array(
              readFileSync(
                join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
              ),
            ),
            warnings: existsSync(report) ? readFileSync(report, 'utf8') : '',
          },
        ];
      }),
    );
  } finally {
    rig.dispose();
    delete book['defaults'];
  }
}

const messages = (output: Output): string[] =>
  reportRows(output.warnings, 'MARGINALIA_PICTURE_SHRUNK').map(
    (r) => r.message,
  );
const pictures = (output: Output): PdfPage[] =>
  readPdfPages(output.pdf).filter((p) => p.footerImages.length > 0);

const FIT_13 = linesThatFit(roomD(13));
const NONE = {kind: 'builtin'} as const satisfies Source;

let a: Record<string, Output>;
let b: Record<string, Output>;
let c: Record<string, Output>;
beforeAll(async () => {
  expect(FIT_13).toBe(1.9);
  a = await publish({[A4]: {bottom: 13}, [A5]: {bottom: 0, body: 1}}, null);
  b = await publish(
    {[A4]: {bottom: 13}, [A5]: {bottom: 0, body: 1}},
    {page: {marginaliaPictureLines: 3}},
  );
  c = await publish(
    {
      [A4]: {bottom: 30, lines: 3},
      [A5]: {bottom: 0, body: 1, lines: 2},
    },
    {page: {marginaliaPictureLines: 5}},
  );
}, PUBLISH_LIMIT);

describe('RPG Publisher #101 Publish Game: where the lines value came from (F9, Q1 and Q4)', () => {
  it('AC-10: nothing set (built-in 2 lines) at 13 mm: one message per declaration, “built-in 2”, 1.9 lines', () => {
    expect(messages(a[A4]!)).toEqual(
      Array(2).fill(shrunkText(2, 1.9, NONE)) as string[],
    );
    // The pictures are printed all the same, at D.
    for (const page of pictures(a[A4]!)) {
      const image = page.footerImages[0]!;
      expect(image.bottom - image.top).toBeCloseTo(roomD(13), 1);
    }
  });

  it('AC-10: the Defaults set 3 lines, the preset nothing: “in the Defaults”, set to 3 lines, 1.9 fit', () => {
    expect(messages(b[A4]!)).toEqual(
      Array(2).fill(shrunkText(3, 1.9, {kind: 'defaults'})) as string[],
    );
  });

  it('AC-10: no room (D under 1 pt), nothing set: no picture, the message of the owner with “built-in 2”', () => {
    expect(roomD(0, 1)).toBeLessThan(1);
    expect(pictures(a[A5]!)).toEqual([]);
    expect(messages(a[A5]!)).toEqual(
      Array(2).fill(noRoomText(2, NONE)) as string[],
    );
  });

  it('AC-10: no room, the Defaults set 3 lines: “in the Defaults”, set to 3 lines', () => {
    expect(pictures(b[A5]!)).toEqual([]);
    expect(messages(b[A5]!)).toEqual(
      Array(2).fill(noRoomText(3, {kind: 'defaults'})) as string[],
    );
  });

  it('AC-10 (SCAR-037): no room, the preset sets 2 lines and the Defaults 5: the preset’s value and its name', () => {
    expect(pictures(c[A5]!)).toEqual([]);
    expect(messages(c[A5]!)).toEqual(
      Array(2).fill(noRoomText(2, {kind: 'preset', name: A5})) as string[],
    );
  });

  it('AC-10 (SCAR-037): the preset sets 3 lines that fit at 30 mm while the Defaults say 5: 3 lines, no message', () => {
    expect(messages(c[A4]!)).toEqual([]);
    const shown = pictures(c[A4]!);
    expect(shown.length).toBeGreaterThan(2);
    for (const page of shown) {
      const image = page.footerImages[0]!;
      expect(image.bottom - image.top).toBeCloseTo(29.46, 1);
    }
  });
});
