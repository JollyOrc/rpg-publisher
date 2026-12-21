// Test support for RPG Publisher US-021 AC-9 (#100), the unit side: the
// walker that reads the Typst `convert` writes the way the folio row reads it
// (a `<o2t-marginalia>` mark sets the value in force, `<o2t-part-start>` ends
// it), the exact warning texts, and small helpers. Reader checks (SCAR-028) are
// in unit/rpgp-issue-100-marginalia-levels-followup.test.ts.
// Invented text only (SCAR-035).
import {run, SETTINGS} from './convert';

export const FOLIOS = {
  settings: {
    ...SETTINGS,
    pageFurniture: {folios: true, runningHeader: true, runningHeaderLevel: 2},
  },
};
export const mark = (value: string): string =>
  `%% chapter-marginalia: ${value} %%`;
export const carried = (value: string): string =>
  `\`\`\`o2t-marginalia\n${value}\n\`\`\``;

/**
 * AC-9 (F10, SCAR-023): the `MARGINALIA_IGNORED` texts. Each is today's
 * message with only "level-1 heading" worded "heading of level 1 to 3"; the
 * second one has no "level-1 heading" today ("is not level 1"), so only its
 * level is widened. The third (a second comment) is unchanged.
 */
export const MESSAGES = {
  misplaced:
    'A %% chapter-marginalia %% comment must stand on its own line next to a heading of level 1 to 3; not used',
  notAChapter:
    'The property chapter-marginalia of a note whose heading is not level 1 to 3 in this book; not used',
  noHeading:
    'The property chapter-marginalia has no heading of level 1 to 3 to belong to; not used',
  second:
    'A second %% chapter-marginalia %% comment at the same heading; the first one is used',
  /** Compile's: `note` is the note's name as it reports it. */
  compile: (note: string): string =>
    `The property chapter-marginalia of "${note}" has no heading of level 1 to 3 to belong to; not carried`,
};

const BODY = String.raw`#metadata\((?:none|\(line: \d+, body: \[(.*?)\]\))\) <o2t-marginalia>`;
export const MARK = new RegExp(`^${BODY}$`);
const MARK_ANY = new RegExp(`${BODY}|<o2t-part-start>`, 'g');
const PART_START = /<o2t-part-start>/;
const HEADING = /^(={1,6}) (.*?)(?: <[^<>]*>)?$/;
const HEADING_CALL = /^#heading\(level: (\d)[^\]]*\)\[(.*?)\](?: <[^<>]*>)?$/;
/** A glossary term: run-in, or alone in a sticky block. Level 0 below. */
const TERM_RUN_IN = /^#glossary-term\[(.*?)\] <[^<>]*>/;
const TERM_ALONE =
  /^#block\(sticky: true\)\[#glossary-term\(run-in: false\)\[(.*?)\] <[^<>]*>\]$/;

/** A heading of the Typst and the value the folio row reads under it. */
export interface Stop {
  /** 1 to 6; 0 for a glossary term. */
  level: number;
  title: string;
  value: string | null;
}

/**
 * The headings (and glossary terms) in order, each with the value in force at
 * the end of it (before the next one starts). A line that ends in
 * `<o2t-marginalia>` and is no mark throws: a broken mark must not read as a
 * clear (F4, SCAR-028).
 */
export function stops(typ: string): Stop[] {
  const out: Stop[] = [];
  let value: string | null = null;
  // AC-9 (#100, F7): a run-in term's mark opens its paragraph, on the line
  // before the term; it is read as the term's own, after the term.
  const lines = typ.split('\n');
  for (const [i, next] of lines.entries()) {
    const before = lines[i - 1];
    if (
      i > 0 &&
      TERM_RUN_IN.test(next) &&
      before !== undefined &&
      MARK.test(before)
    ) {
      lines[i - 1] = next;
      lines[i] = before;
    }
  }
  for (const line of lines) {
    const heading = HEADING.exec(line) ?? HEADING_CALL.exec(line);
    const term = TERM_RUN_IN.exec(line) ?? TERM_ALONE.exec(line);
    const set = MARK.exec(line);
    if (heading !== null) {
      out.push({
        level: heading[1]!.startsWith('=')
          ? heading[1]!.length
          : Number(heading[1]),
        title: heading[2]!,
        value: null,
      });
    } else if (term !== null) {
      out.push({level: 0, title: term[1]!, value: null});
    } else if (set !== null) {
      value = set[1] ?? null;
    } else if (line.endsWith('<o2t-marginalia>')) {
      throw new Error(`a mark that is not read: ${line}`);
    } else if (PART_START.test(line)) value = null;
    const last = out.at(-1);
    if (last !== undefined) last.value = value;
  }
  return out;
}

/**
 * The value in force at the first place where `needle` stands in `typ`,
 * whatever line a mark is on: the last mark (or part start) before that
 * place. `undefined` when `needle` is not there (F7: a run-in term's text).
 */
export function valueAt(
  typ: string,
  needle: string,
): string | null | undefined {
  const at = typ.indexOf(needle);
  if (at < 0) return undefined;
  let value: string | null = null;
  for (const m of typ.matchAll(MARK_ANY)) {
    if (m.index >= at) break;
    value = m[0] === '<o2t-part-start>' ? null : (m[1] ?? null);
  }
  return value;
}

export const read = async (
  source: string,
  over: Record<string, unknown> = {},
) => {
  const {typ, warnings, assets} = await run(source, {...FOLIOS, ...over});
  return {
    typ,
    assets,
    warnings,
    stops: stops(typ),
    /** `title: value` of every heading up to level 3, as the row reads. */
    values: stops(typ)
      .filter((s) => s.level >= 1 && s.level <= 3)
      .map((s) => `${s.title}: ${s.value ?? '-'}`),
    ignored: warnings.filter((w) => w.code === 'MARGINALIA_IGNORED'),
    others: warnings.filter((w) => w.code !== 'MARGINALIA_IGNORED'),
  };
};
/** `# Top` and the headings that lead down to `level` (no level is skipped). */
export const down = (level: number): string =>
  ['# Top', '## Mid', '### Sub', '#### Deep', '##### Deeper']
    .slice(0, Math.max(level - 1, 1))
    .join('\n\nText.\n\n');
/** The 1-based line of `source` that contains `needle`. */
export const lineOf = (source: string, needle: string): number =>
  source.split('\n').findIndex((l) => l.includes(needle)) + 1;
