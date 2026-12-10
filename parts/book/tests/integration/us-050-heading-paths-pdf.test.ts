// US-050 against the real compiler (integration, offline): every heading-path
// link compiles (a missing label is a compile error) and reads back as a link
// to the label of the intended heading — the second `Intro`, not the first;
// the level-check note compiles with exactly the expected warnings. A label
// is unique in the document (US-002 AC-3), so the right label is the right
// place in the PDF. Time limits as in us-004-links-roundtrip (SCAR-030).
// Source of truth: docs/user-stories/US-050-heading-paths-and-quoted-headings.md.
import {describe, expect, it} from 'vitest';
import {blocks} from '../support/blocks';
import {withCalloutHarness} from '../support/sample';
import {diagnose, plainText} from '../support/typst-node';

const LANTERN =
  '# Lantern\n\n## One\n\n### Intro\n\n## Two\n\n> ### Intro\n\n## Three\n\n### Intro';

/** Compiles `md` after LANTERN; returns what Typst reads of `md`'s paragraph. */
async function read(md: string): Promise<string> {
  const {typ} = blocks(`${LANTERN}\n\n${md}`);
  const errors = (await diagnose(`${typ}\n`)).filter(
    (d) => d.severity === 'error',
  );
  expect(
    errors.map((e) => e.message),
    md,
  ).toEqual([]);
  const text = await plainText(`\n${typ}`);
  return text.split('<parbreak>').pop() ?? text;
}

describe('US-050 AC-1, AC-3, AC-5 heading paths compile and point to the intended heading', () => {
  it('US-050 AC-1, AC-3, AC-5: every link form of a path reads back as a link to the intended label', async () => {
    const cases: [string, string][] = [
      ['[x](#Two#Intro)', 'h-intro-2'], // quoted target (AC-5)
      ['[[#Two#Intro]]', 'h-intro-2'],
      ['[[Lantern#Three#Intro]]', 'h-intro-3'],
      ['[x](Lantern.md#Three#Intro)', 'h-intro-3'],
      ['[x](#Lantern#Three#Intro)', 'h-intro-3'],
      ['[x](#one#intro)', 'h-intro'],
    ];
    for (const [md, label] of cases) {
      expect(await read(md), md).toMatch(new RegExp(`^<link <${label}>>`));
    }
  }, 60_000);
});

describe('US-050 AC-8 quoted headings and the level check (compiler)', () => {
  it('US-050 AC-8: a note with a quoted and a callout heading compiles; only the real jump is reported', async () => {
    const md =
      '### A\n\n##### B\n\n> ### Notes\n\n> [!note] N\n> ## Aside\n\n##### C';
    const {typ, warnings} = blocks(md);
    const errors = (await diagnose(`${withCalloutHarness(typ)}\n`)).filter(
      (d) => d.severity === 'error',
    );
    expect(errors).toEqual([]);
    expect(warnings.filter((w) => w.code === 'HEADING_LEVEL_SKIPPED')).toEqual([
      {
        code: 'HEADING_LEVEL_SKIPPED',
        message: 'Heading level jumps from 3 to 5',
        line: 3,
      },
    ]);
  }, 60_000);
});
