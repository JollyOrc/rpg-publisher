// US-053 AC-19 (issue #96) — a heading inside a keep region is a top-level
// heading: with the contents on it is written as the heading it would be
// without the marker (a listed `=` line), not as the unlisted `#heading(…)`
// of a heading in a callout, quote or list item (US-027 AC-3). Every source
// of a region (heading marker, block markers, `o2t-keep` block), the levels
// 1 to 3, depth 1 to 3 of the contents, printed book matter, and the guards:
// a heading in a callout, quote or list item inside a region stays unlisted;
// with the contents off nothing changes. The PDF side (contents lines,
// bookmarks, running header) is tests/integration/us-053-keep-contents-pdf.test.ts.
// Source of truth: docs/user-stories/US-053-keep-together-reliably.md AC-19.
// Red until #96 is fixed (2026-12-17).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import {SETTINGS, run} from '../support/convert';

const KEEP = '%% keep %%';
const END = '%% /keep %%';
const UNLISTED = 'outlined: false';

const convertWith = (source: string, depth = 3, over: object = {}) =>
  run(source, {
    settings: {
      ...SETTINGS,
      ...over,
      toc: {depth},
    } as unknown as ConvertSettings,
  });

/** The line of the Typst that carries `label`, or '' when none does. */
const lineOf = (typ: string, label: string): string =>
  typ
    .split('\n')
    .find((l) => l.includes(`<${label}>`))
    ?.trim() ?? '';

/** The same note without any marker: the control of each case. */
const without = (source: string): string =>
  source
    .replace(/ %% keep %%/g, '')
    .replace(/^%% \/?keep %%\n/gm, '')
    .replace(/^```o2t-keep\n```\n\n/gm, '');

const SOURCES: readonly [string, string, string][] = [
  [
    'heading marker, level 1',
    `# Alpha\n\nText.\n\n# Tides ${KEEP}\n\nText.\n\n# Beta\n\nText.\n`,
    'h-tides',
  ],
  [
    'heading marker, level 2',
    `# Book\n\n## Alpha\n\nText.\n\n## Tides ${KEEP}\n\nText.\n\n## Beta\n\nText.\n`,
    'h-tides',
  ],
  [
    'heading marker, level 3',
    `# Book\n\n## Part\n\n### Alpha\n\nText.\n\n### Tides ${KEEP}\n\nText.\n\n### Beta\n\nText.\n`,
    'h-tides',
  ],
  [
    'block markers around a heading',
    `# Alpha\n\nText.\n\n${KEEP}\n\n# Tides\n\nText.\n\n${END}\n\n# Beta\n\nText.\n`,
    'h-tides',
  ],
  [
    'block markers, heading after a first paragraph',
    `# Alpha\n\nText.\n\n${KEEP}\n\nFirst.\n\n## Tides\n\nText.\n\n${END}\n\n# Beta\n\nText.\n`,
    'h-tides',
  ],
  [
    'o2t-keep block (the note property typst-keep, compiled)',
    '# Alpha\n\nText.\n\n```o2t-keep\n```\n\n# Tides\n\nText.\n\n# Beta\n\nText.\n',
    'h-tides',
  ],
  [
    'o2t-keep block at level 2',
    '# Book\n\n## Alpha\n\nText.\n\n```o2t-keep\n```\n\n## Tides\n\nText.\n\n## Beta\n\nText.\n',
    'h-tides',
  ],
  [
    'sub-heading of a kept section (the outer region keeps it listed)',
    `# Alpha\n\nText.\n\n# Tides ${KEEP}\n\nText.\n\n## Deep\n\nText.\n\n# Beta\n\nText.\n`,
    'h-deep',
  ],
];

describe('US-053 AC-19 a kept heading is written as without the marker', () => {
  for (const depth of [1, 2, 3]) {
    for (const [name, source, label] of SOURCES) {
      it(`AC-19: ${name}, contents depth ${depth}: the heading line is the unmarked one and not unlisted`, async () => {
        const kept = await convertWith(source, depth);
        const plain = await convertWith(without(source), depth);
        const line = lineOf(kept.typ, label);
        expect(line, `heading ${label} in\n${kept.typ}`).not.toBe('');
        expect(line).not.toContain(UNLISTED);
        expect(line).toBe(lineOf(plain.typ, label));
      });
    }
  }

  it('AC-19, the ticket example: Tides with the marker is the same `= Tides <h-tides>` as without it', async () => {
    const {typ} = await convertWith(SOURCES[0]?.[1] as string, 1);
    expect(lineOf(typ, 'h-tides')).toBe('= Tides <h-tides>');
    expect(typ).toContain('#outline(title: none, depth: 1)');
  });

  it('AC-19: a kept heading of a deeper level than the contents depth is as without the marker too', async () => {
    const source = `# Book\n\n## Alpha\n\nText.\n\n### Tides ${KEEP}\n\nText.\n`;
    const kept = await convertWith(source, 1);
    const plain = await convertWith(without(source), 1);
    expect(lineOf(kept.typ, 'h-tides')).toBe(lineOf(plain.typ, 'h-tides'));
  });

  it('AC-19: two kept headings in a row are both listed', async () => {
    const source = `# Alpha ${KEEP}\n\nText.\n\n# Tides ${KEEP}\n\nText.\n`;
    const {typ} = await convertWith(source, 2);
    expect(lineOf(typ, 'h-alpha')).toBe('= Alpha <h-alpha>');
    expect(lineOf(typ, 'h-tides')).toBe('= Tides <h-tides>');
  });

  it('AC-19: a kept heading whose text needs escaping is escaped as without the marker', async () => {
    const source = `# Alpha\n\nText.\n\n# *Tides* #1 ${KEEP}\n\nText.\n`;
    const kept = await convertWith(source, 2);
    const plain = await convertWith(without(source), 2);
    expect(lineOf(kept.typ, 'h-tides-1')).toBe(lineOf(plain.typ, 'h-tides-1'));
    expect(lineOf(kept.typ, 'h-tides-1')).not.toBe('');
  });
});

describe('US-053 AC-19 printed book matter in a kept region', () => {
  const part = '```o2t-book-part\ncolophon\n```';
  it('AC-19: a printed colophon heading with the marker has no number, as without it', async () => {
    const source = `# Book\n\n## Rules\n\nBody.\n\n${part}\n## Imprint ${KEEP}\n\nPrinted.\n`;
    const over = {book: {colophonHeading: 'printed'}};
    const kept = await convertWith(source, 2, over);
    const plain = await convertWith(without(source), 2, over);
    expect(lineOf(kept.typ, 'h-imprint')).not.toBe('');
    expect(lineOf(kept.typ, 'h-imprint')).toBe(lineOf(plain.typ, 'h-imprint'));
  });
});

describe('US-053 AC-19 guards: what stays unlisted', () => {
  it('AC-19 guard: a heading in a callout inside a kept region is still unlisted and bookmarked', async () => {
    const source = `# Alpha\n\nText.\n\n# Tides ${KEEP}\n\n> [!note]\n> ## Boxed\n> Inside.\n\n# Beta\n\nText.\n`;
    const {typ} = await convertWith(source, 2);
    expect(lineOf(typ, 'h-boxed')).toBe(
      '#heading(level: 2, outlined: false, bookmarked: true)[Boxed] <h-boxed>',
    );
    expect(lineOf(typ, 'h-tides')).toBe('= Tides <h-tides>');
  });

  it('AC-19 guard: a heading in a quote or list item inside block markers is still unlisted', async () => {
    const source = `# Alpha\n\n${KEEP}\n\nText.\n\n> ## Quoted\n> Inside.\n\n- ## Listed\n  Item.\n\n${END}\n`;
    const {typ} = await convertWith(source, 2);
    expect(lineOf(typ, 'h-quoted')).toContain(UNLISTED);
    expect(lineOf(typ, 'h-listed')).toContain(UNLISTED);
  });

  it('AC-19 guard: a heading in a callout outside any region is still unlisted', async () => {
    const source = '# Alpha\n\n> [!note]\n> ## Boxed\n> Inside.\n';
    const {typ} = await convertWith(source, 2);
    expect(lineOf(typ, 'h-boxed')).toContain(UNLISTED);
  });

  it('AC-19 guard: with the contents off a kept heading is the same `=` line (no contents, nothing unlisted)', async () => {
    const source = `# Alpha\n\nText.\n\n# Tides ${KEEP}\n\nText.\n`;
    const {typ} = await convertWith(source, 0);
    expect(lineOf(typ, 'h-tides')).toBe('= Tides <h-tides>');
    expect(typ).not.toContain(UNLISTED);
  });
});
