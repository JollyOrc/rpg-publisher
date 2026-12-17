// US-004: where a link points. Pure and computed from the tree alone: no
// Obsidian, Node, or I/O imports. The link emitter writes the Typst; this module
// decides what an address is and which heading an internal link finds.
import type {HeadingIndex, HeadingInfo} from './headings';
import type {WikilinkNode} from './types';
import {nameFold} from '../../../../../src/core/merge/name-key';

/** What an address of a Markdown link is (US-004 AC-1f, AC-3, AC-8, AC-9). */
export type Href =
  | {kind: 'empty'}
  /** `#Heading`: the decoded text after `#`. */
  | {kind: 'anchor'; target: string}
  /** A `.md` note: the decoded anchor, else the file name without `.md`. */
  | {kind: 'note'; target: string}
  /** Starts with a scheme (two or more letters, then `:`). */
  | {kind: 'external'}
  /** Everything else: a file on disk; `path` is URL-decoded. */
  | {kind: 'file'; path: string};

/** URL-decodes `text`; an invalid `%` sequence leaves it as written. */
function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** US-004 AC-1f, AC-3, AC-8, AC-9: classifies the address of a link. */
export function classifyHref(href: string): Href {
  const h = href.trim();
  if (h.startsWith('#')) {
    const target = decode(h.slice(1));
    return target === '' ? {kind: 'empty'} : {kind: 'anchor', target};
  }
  if (h === '') return {kind: 'empty'};
  if (/^[a-z][a-z0-9+.-]+:/i.test(h)) return {kind: 'external'};
  const hash = h.indexOf('#');
  const path = decode(hash < 0 ? h : h.slice(0, hash));
  if (/\.md$/i.test(path)) {
    const anchor = hash < 0 ? '' : decode(h.slice(hash + 1));
    const stem = (path.split('/').pop() ?? '').replace(/\.md$/i, '');
    return {kind: 'note', target: anchor === '' ? stem : anchor};
  }
  return {kind: 'file', path: decode(h)};
}

const norm = (text: string): string =>
  nameFold(text).replace(/\s+/g, ' ').trim();

/** GitHub-style slug: letters, digits and `-` stay, blanks become `-`. */
const githubSlug = (text: string): string =>
  norm(text)
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');

const LEADING_NUMBER = /^\d+(?:\.\d+)*\.?[\s-]+/;

/** Which rule found the headings, and the headings in document order. */
export interface Resolution {
  rule: 1 | 2 | 3;
  matches: readonly HeadingInfo[];
}

/** Rules 1 and 2 of US-004 AC-8b for one target. */
function matchTarget(
  target: string,
  list: readonly HeadingInfo[],
): readonly HeadingInfo[] {
  const text = norm(target);
  const byText = list.filter((h) => norm(h.text) === text);
  if (byText.length > 0) return byText;
  const slug = githubSlug(target);
  if (slug === '') return [];
  return list.filter((h) => {
    const own = githubSlug(h.text);
    return own === slug || own === text;
  });
}

/**
 * US-004 AC-2, AC-3, AC-8b: the headings an internal link finds. Rule 1
 * compares the heading text, rule 2 the GitHub-style slug, rule 3 repeats both
 * with a leading number removed from the target; the first rule that finds a
 * heading wins. `null` when nothing matches. Never changes `index`.
 *
 * US-050 AC-1, AC-2, AC-6: only when the whole target finds nothing and holds
 * a `#` is it read as a heading path (`Two#Intro`): see {@link resolvePath}.
 *
 * RPG Publisher US-018 AC-10 (#82): a target that finds nothing is tried again
 * without its `%% … %%` and `<!-- … -->` comments, which a heading's text
 * never holds here.
 *
 * RPG Publisher US-018 AC-12 (#84): when that finds nothing either, the target
 * is tried against the headings with the words of their `%% … %%` comments as
 * spaces, as Obsidian writes a link to `## Pier %% columns %%`:
 * `[[#Pier columns]]`. Only then, so no target that found a heading before
 * finds another one; see {@link withMarkerWords}.
 */
export function resolveHeading(
  target: string,
  index: HeadingIndex,
): Resolution | null {
  const found = resolveWhole(target, index.list) ?? resolvePath(target, index);
  if (found !== null) return found;
  const plain = target.replace(/%%.+?%%|<!--.*?-->/g, ' ');
  const retried =
    plain === target || plain.trim() === ''
      ? null
      : (resolveWhole(plain, index.list) ?? resolvePath(plain, index));
  if (retried !== null) return retried;
  const marked = withMarkerWords(index);
  if (marked === null) return null;
  const again =
    resolveWhole(target, marked.index.list) ??
    resolvePath(target, marked.index);
  if (again === null) return null;
  return {
    rule: again.rule,
    matches: again.matches.map((info) => marked.original.get(info) ?? info),
  };
}

/** The headings of an index as {@link withMarkerWords} reads them. */
const MARKED = new WeakMap<
  HeadingIndex,
  {index: HeadingIndex; original: Map<HeadingInfo, HeadingInfo>} | null
>();

/**
 * US-018 AC-12: the headings whose text holds the words of their `%% … %%`
 * comments (`HeadingInfo.withMarkers`), as a second index with the same
 * order, levels and quotes, and the map back to the real headings (a match is
 * always reported as the real heading, so its text and label are unchanged).
 * `null` when no heading has a comment. Computed once per index.
 */
function withMarkerWords(index: HeadingIndex): {
  index: HeadingIndex;
  original: Map<HeadingInfo, HeadingInfo>;
} | null {
  if (MARKED.has(index)) return MARKED.get(index) ?? null;
  let result: {
    index: HeadingIndex;
    original: Map<HeadingInfo, HeadingInfo>;
  } | null = null;
  if (index.list.some((info) => info.withMarkers !== null)) {
    const original = new Map<HeadingInfo, HeadingInfo>();
    const list = index.list.map((info) => {
      const copy = {...info, text: info.withMarkers ?? info.text};
      original.set(copy, info);
      return copy;
    });
    result = {index: {list, byNode: new Map()}, original};
  }
  MARKED.set(index, result);
  return result;
}

/** Rules 1 to 3 of US-004 AC-8b for one target, against `list`. */
function resolveWhole(
  target: string,
  list: readonly HeadingInfo[],
): Resolution | null {
  const first = matchTarget(target, list);
  if (first.length > 0) {
    const rule = norm(first[0]?.text ?? '') === norm(target) ? 1 : 2;
    return {rule, matches: first};
  }
  const stripped = target.replace(LEADING_NUMBER, '');
  if (stripped !== target && stripped.trim() !== '') {
    const third = matchTarget(stripped, list);
    if (third.length > 0) return {rule: 3, matches: third};
  }
  return null;
}

/**
 * US-050 AC-1, AC-5: for each heading of the index, the position of its
 * nearest parent — the nearest heading before it with a smaller level that is
 * not quoted — or -1. Computed once per index.
 */
const PARENTS = new WeakMap<HeadingIndex, readonly number[]>();
function parentsOf(index: HeadingIndex): readonly number[] {
  const known = PARENTS.get(index);
  if (known !== undefined) return known;
  const parents = index.list.map((info, i) => {
    for (let j = i - 1; j >= 0; j -= 1) {
      const before = index.list[j];
      if (before !== undefined && !before.quoted && before.depth < info.depth)
        return j;
    }
    return -1;
  });
  PARENTS.set(index, parents);
  return parents;
}

/**
 * US-050 AC-1, AC-4 to AC-6: a heading path `A#B#C`. Parts are trimmed and
 * empty parts skipped; each part is matched with the rules of
 * {@link resolveWhole}. The headings the last part matches are kept when
 * their parents (nearest first, quoted headings never) contain the earlier
 * parts in order: `B`, then above it `A`; parents may be skipped. The rule of
 * the last part is reported; `null` when nothing fits.
 */
function resolvePath(target: string, index: HeadingIndex): Resolution | null {
  if (!target.includes('#')) return null;
  const parts = target
    .split('#')
    .map((part) => part.trim())
    .filter((part) => part !== '');
  const last = parts.pop();
  if (last === undefined) return null;
  const found = resolveWhole(last, index.list);
  if (found === null || parts.length === 0) return found;
  const sets = parts.map(
    (part) => new Set(resolveWhole(part, index.list)?.matches ?? []),
  );
  const position = new Map(index.list.map((info, i) => [info, i]));
  const parents = parentsOf(index);
  const fits = (info: HeadingInfo): boolean => {
    let wanted = sets.length - 1;
    let at = parents[position.get(info) ?? -1] ?? -1;
    while (at >= 0 && wanted >= 0) {
      const parent = index.list[at];
      if (parent !== undefined && sets[wanted]?.has(parent) === true)
        wanted -= 1;
      at = parents[at] ?? -1;
    }
    return wanted < 0;
  };
  const matches = found.matches.filter(fits);
  return matches.length === 0 ? null : {rule: found.rule, matches};
}

/**
 * US-004 AC-2, US-050 AC-3: the target of a wikilink: its whole anchor (a
 * heading path such as `Two#Intro` stays whole), else the file part. `null`
 * for a block reference (the last part starts with `^`) or an empty target.
 */
export function wikilinkTarget(node: WikilinkNode): string | null {
  const target =
    node.anchor !== null && node.anchor !== '' ? node.anchor : node.file;
  const last = (target.split('#').pop() ?? '').trim();
  return target.trim() === '' || last.startsWith('^') ? null : target;
}

/**
 * US-004 AC-1d: removes a backslash in front of an ASCII punctuation character
 * (the parser keeps the escapes of a bare address as written).
 */
export function unescapeAddress(text: string): string {
  return text.replace(/\\([!-/:-@[-`{-~])/g, '$1');
}

/**
 * US-004 AC-7: true when the name of an embed is a note (no file extension, or
 * `.md`). An extension is a dot, a letter and up to four letters or digits.
 */
export function isNoteEmbed(file: string): boolean {
  return /\.md$/i.test(file) || !/\.[A-Za-z][A-Za-z0-9]{0,4}$/.test(file);
}
