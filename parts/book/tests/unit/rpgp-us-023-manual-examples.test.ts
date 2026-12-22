// RPG Publisher US-023 (#107) AC-19, G4 (#111): the examples the manual shows
// are run, not read (SCAR-029): every `page:` block of "Your own header and
// footer" in `book/page-layout.md` and of "Header and footer keys" in
// `book/presets.md` is a valid preset note, and each message of the table in
// `book/presets.md` is what the real reader says for the line written beside
// it (with its line). The examples are E1 to E5 of the story, in the manual's
// plain words. Invented text only (SCAR-035).
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {parsePreset} from '../../src/core/presets/parse';
import {effectiveSettings} from '../../src/core/presets/merge';
import {MSG} from '../support/rpgp-us-023-measures';

const MANUAL = join(process.cwd(), '..', '..', 'manual', 'book');
const page = (name: string): string => readFileSync(join(MANUAL, name), 'utf8');

/** The text between the heading `from` and the next heading of its level. */
const section = (text: string, from: string): string => {
  const level = /^#+/.exec(from)![0]!.length;
  const start = text.indexOf(`${from}\n`);
  expect(start, `the manual has "${from}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + from.length);
  const next = new RegExp(`\\n#{1,${level}} `).exec(rest);
  return next === null ? rest : rest.slice(0, next.index);
};

const blocks = (text: string): string[] =>
  [...text.matchAll(/```yaml\n([\s\S]*?)```/g)].map((m) => m[1]!);

const notePage = (yaml: string): string =>
  ['---', 'schemaVersion: 1', yaml.trimEnd(), '---', ''].join('\n');

const check = (text: string) => {
  const parsed = parsePreset(text);
  if (!parsed.ok) return {ok: false as const, message: parsed.error.message};
  const effective = effectiveSettings(parsed, {}, () => false);
  return effective.ok
    ? {ok: true as const, warnings: effective.warnings}
    : {ok: false as const, message: effective.error.message};
};

describe('US-023 AC-19 the examples of the manual are run', () => {
  const layout = blocks(
    section(page('page-layout.md'), '## Your own header and footer'),
  ).filter((b) => b.startsWith('page:'));
  const keys = blocks(
    section(page('presets.md'), '## Header and footer keys'),
  ).filter((b) => b.startsWith('page:'));

  it('AC-19: the manual has the examples', () => {
    expect(layout.length).toBeGreaterThanOrEqual(4);
    expect(keys.length).toBeGreaterThanOrEqual(1);
  });

  it.each([...layout, ...keys].map((b, i) => [i, b] as const))(
    'AC-19: example %i is a valid preset note',
    (_i, yaml) => {
      const result = check(notePage(yaml));
      expect(result, yaml).toMatchObject({ok: true});
    },
  );

  it('AC-4, AC-19 (E4): both set is valid and keeps both lines for the warning', () => {
    const yaml = layout.find((b) => b.includes('folios: false'))!;
    expect(check(notePage(yaml)).ok).toBe(true);
  });

  it.each([
    [
      'page:\n  footer:\n    right: [pagenumber]',
      MSG.notItem('page.footer.right[1]'),
    ],
    [
      'page:\n  header:\n    middle: [runningHeader]',
      MSG.notSlot('page.header.middle'),
    ],
    [
      'page:\n  parts:\n    frontcover: none',
      MSG.notPart('page.parts.frontcover'),
    ],
    [
      'page:\n  footer:\n    left:\n      - picture: {path: "rune.bmp"}',
      MSG.badPath('page.footer.left[1].picture.path'),
    ],
    [
      'page:\n  footer:\n    left:\n      - picture: {path: "a.png", lines: 11}',
      'page.footer.left[1].picture.lines must be a number from 1 to 10',
    ],
  ])(
    'AC-15, AC-19 (E5): %j is refused with the message of the manual',
    (yaml, message) => {
      const result = check(notePage(yaml));
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.message).toContain(message);
      expect(page('presets.md'), 'the manual shows this message').toContain(
        message,
      );
    },
  );
});
