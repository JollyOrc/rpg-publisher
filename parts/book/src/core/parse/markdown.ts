// US-014: the configured markdown-it instance (decision: docs/technical/markdown-parser.md).
// Pure: no Obsidian, Node, or I/O imports.
import MarkdownIt, {type MarkdownIt as Md} from 'markdown-it';
import footnote from 'markdown-it-footnote';
import mark from 'markdown-it-mark';
import tasks from 'markdown-it-task-lists';

/** Longest footnote label scanned, so that `[^` repeated cannot go quadratic. */
const MAX_LABEL = 200;

/**
 * `[[file#anchor|alias]]` and `![[file|size]]` as an inline rule. It runs
 * before `link`, so it also works around emphasis and code (`[[A|*b*]]`,
 * `` `[[A]]` `` stays code). An unclosed or empty `[[` is literal text.
 */
function wikilink(md: Md): void {
  md.inline.ruler.before('link', 'wikilink', (state, silent) => {
    const src = state.src;
    let pos = state.pos;
    const embed = src.charCodeAt(pos) === 0x21; // !
    if (embed) pos++;
    if (src.charCodeAt(pos) !== 0x5b || src.charCodeAt(pos + 1) !== 0x5b) {
      return false;
    }
    const end = src.indexOf(']]', pos + 2);
    if (end < 0) return false;
    const inner = src.slice(pos + 2, end);
    if (inner === '' || inner.includes('\n') || inner.includes('[')) {
      return false;
    }
    if (!silent) {
      // `\|` is the escaped pipe inside a table cell.
      const split = /^([^|]*?)\\?\|([\s\S]*)$/.exec(inner);
      const target = split ? (split[1] as string) : inner;
      const alias = split ? (split[2] as string) : null;
      const hash = target.indexOf('#');
      const token = state.push(embed ? 'embed' : 'wikilink', '', 0);
      token.meta = {
        file: hash < 0 ? target : target.slice(0, hash),
        anchor: hash < 0 ? null : target.slice(hash + 1),
        alias,
      };
    }
    state.pos = end + 2;
    return true;
  });
}

/**
 * `[^label]` is always a reference, also when no definition exists, so that
 * US-005 can report FOOTNOTE_UNDEFINED. Replaces the plugin's own rule.
 */
function footnoteReference(md: Md): void {
  md.inline.ruler.at('footnote_ref', (state, silent) => {
    const src = state.src;
    const pos = state.pos;
    if (src.charCodeAt(pos) !== 0x5b || src.charCodeAt(pos + 1) !== 0x5e) {
      return false;
    }
    let end = pos + 2;
    const limit = Math.min(src.length, pos + 2 + MAX_LABEL);
    while (end < limit && src.charCodeAt(end) !== 0x5d) {
      const c = src.charCodeAt(end);
      if (c === 0x20 || c === 0x0a || c === 0x09 || c === 0x5b) return false;
      end++;
    }
    if (end >= limit || end === pos + 2) return false;
    if (!silent) {
      const token = state.push('footnote_ref', '', 0);
      token.meta = {label: src.slice(pos + 2, end)};
    }
    state.pos = end + 1;
    return true;
  });
}

/**
 * The cells of one table line, like markdown-it counts them: split at every
 * pipe that is not escaped (also inside code), outer empty cells dropped.
 */
function cellCount(line: string): number {
  const cells: string[] = [];
  let last = 0;
  for (let i = 0; i < line.length; i++) {
    if (line.charCodeAt(i) === 0x7c && line.charCodeAt(i - 1) !== 0x5c) {
      cells.push(line.slice(last, i));
      last = i + 1;
    }
  }
  cells.push(line.slice(last));
  if (cells[0] === '') cells.shift();
  if (cells.at(-1) === '') cells.pop();
  return cells.length;
}

interface RuleEntry {
  name: string;
  fn: unknown;
  alt: string[];
}

/**
 * US-005 AC-3: markdown-it cuts the cells of a row that are beyond the
 * header; this wrapper keeps their number in the `tr_open` token
 * (`meta.extraCells`) so that the emitter can report them.
 */
function tableExtraCells(md: Md): void {
  type TableRule = (
    state: Md['block']['State']['prototype'],
    start: number,
    end: number,
    silent: boolean,
  ) => boolean;
  const entry = (
    md.block.ruler as unknown as {__rules__: RuleEntry[]}
  ).__rules__.find((rule) => rule.name === 'table');
  if (entry === undefined) return;
  const original = entry.fn as TableRule;
  md.block.ruler.at(
    'table',
    (state, start, end, silent) => {
      const first = state.tokens.length;
      if (!original(state, start, end, silent)) return false;
      if (silent) return true;
      const rows = state.tokens.slice(first);
      const columns = rows.filter((t) => t.type === 'th_open').length;
      for (const tr of rows) {
        const line = tr.map?.[0];
        if (tr.type !== 'tr_open' || line === undefined || line === start) {
          continue;
        }
        const text = state.src
          .slice(state.bMarks[line], state.eMarks[line])
          .trim();
        const extra = cellCount(text) - columns;
        if (extra > 0) tr.meta = {extraCells: extra};
      }
      return true;
    },
    {alt: entry.alt},
  );
}

/**
 * US-005 AC-4c: where the footnote plugin finds no closing `]` the `^[` stays
 * literal text; this token lets the tree mark it, so that the emitter can warn.
 */
function unclosedNote(md: Md): void {
  md.inline.ruler.after(
    'footnote_inline',
    'footnote_unclosed',
    (state, silent) => {
      const src = state.src;
      const pos = state.pos;
      if (src.charCodeAt(pos) !== 0x5e || src.charCodeAt(pos + 1) !== 0x5b) {
        return false;
      }
      if (!silent) state.push('footnote_unclosed', '', 0);
      state.pos = pos + 2;
      return true;
    },
  );
}

/**
 * US-053 AC-1: a region marker line — `%% keep %%` or `%% /keep %%` alone on
 * its line, inner text trimmed and case ignored; RPG Publisher US-019 AC-8:
 * also `%% images <pieces> %%` and `%% /images %%`; US-020 adds
 * `%% spread %%`, US-021 `%% chapter-marginalia: <text> %%`. Only these lines end the
 * block above them (owner G-1, 2026-12-08); every other `%%` line keeps its 0.26.0
 * behaviour (AC-2).
 */
const REGION_MARKER_LINE =
  /^%%\s*(?:\/?keep|spread|\/images|images(?:\s(?:(?!%%).)*)?|chapter-marginalia\s*:(?:(?!%%).)*)\s*%%$/i;

/**
 * US-052 (#227 fix, M45): Obsidian's `%% … %%` comment as an inline rule, the
 * same conversion Obsidian's own AST does — `%% keep %%` becomes the HTML
 * comment `<!-- keep -->`, which `build.ts` reads as a comment node. Runs
 * before `link` (after `backticks`, so code spans stay literal); single-line
 * only, an unclosed or empty `%%` is literal text.
 */
function obsidianComment(md: Md): void {
  // A line that is only a comment is a block-level comment (Obsidian's AST
  // does the same), so a standalone `%% keep %%` marker reaches the tree as a
  // block comment node, not wrapped in a paragraph. US-053 AC-1: a region marker
  // line also interrupts a paragraph, reference, quote or list (and, through
  // the `blockquote` terminators, a table); in that check (`silent`) only a
  // marker line matches, so other comment lines stay in their block (AC-2).
  md.block.ruler.before(
    'paragraph',
    'obsidian_comment_block',
    (state, startLine, endLine, silent) => {
      if ((state.sCount[startLine] ?? 0) - state.blkIndent >= 4) return false;
      const line = state.src
        .slice(state.bMarks[startLine], state.eMarks[startLine])
        .trim();
      const m = /^%%([\s\S]*?)%%$/.exec(line);
      if (m === null || m[1] === '') return false;
      if (silent) return REGION_MARKER_LINE.test(line);
      const token = state.push('html_block', '', 0);
      token.content = `<!--${m[1]}-->`;
      token.map = [startLine, startLine + 1];
      state.line = startLine + 1;
      return true;
    },
    {alt: ['paragraph', 'reference', 'blockquote', 'list']},
  );
  htmlBlockStopsAtMarker(md);
  md.inline.ruler.before('link', 'obsidian_comment', (state, silent) => {
    const src = state.src;
    const pos = state.pos;
    if (src.charCodeAt(pos) !== 0x25 || src.charCodeAt(pos + 1) !== 0x25) {
      return false;
    }
    const end = src.indexOf('%%', pos + 2);
    if (end < 0 || end === pos + 2) return false;
    if (!silent) {
      const token = state.push('html_inline', '', 0);
      token.content = `<!--${src.slice(pos + 2, end)}-->`;
      token.meta = {percent: true}; // RPG Publisher US-018 AC-12 (#84)
    }
    state.pos = end + 2;
    return true;
  });
}

/**
 * US-053 AC-1: an HTML block ends only at a blank line, so a region marker line
 * directly under one would be swallowed as HTML. This wrapper ends the HTML
 * block before the first marker line at its own indent; the marker line is
 * then read on its own.
 */
function htmlBlockStopsAtMarker(md: Md): void {
  type BlockRule = (
    state: Md['block']['State']['prototype'],
    start: number,
    end: number,
    silent: boolean,
  ) => boolean;
  const entry = (
    md.block.ruler as unknown as {__rules__: RuleEntry[]}
  ).__rules__.find((rule) => rule.name === 'html_block');
  if (entry === undefined) return;
  const original = entry.fn as BlockRule;
  md.block.ruler.at(
    'html_block',
    (state, start, end, silent) => {
      const first = state.tokens.length;
      if (!original(state, start, end, silent)) return false;
      if (silent) return true;
      for (let line = start + 1; line < state.line; line++) {
        if ((state.sCount[line] ?? 0) - state.blkIndent >= 4) continue;
        const text = state.src
          .slice(state.bMarks[line], state.eMarks[line])
          .trim();
        if (!REGION_MARKER_LINE.test(text)) continue;
        const token = state.tokens[first];
        if (token !== undefined) {
          token.content = state.getLines(start, line, state.blkIndent, true);
          token.map = [start, line];
        }
        state.line = line;
        break;
      }
      return true;
    },
    {alt: entry.alt},
  );
}

let instance: Md | undefined;

export function markdown(): Md {
  if (instance === undefined) {
    const md = new MarkdownIt({html: true, linkify: true})
      .use(footnote)
      .use(mark)
      .use(tasks)
      .use(wikilink)
      .use(obsidianComment);
    footnoteReference(md);
    unclosedNote(md);
    tableExtraCells(md);
    // Definitions stay at their place in the stream (also unreferenced ones).
    md.core.ruler.disable('footnote_tail');
    // Bare addresses only with a scheme: `compiledtext.md` is not a link.
    md.linkify.set({fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false});
    // Keep addresses and paths exactly as written (the asset resolver decodes).
    md.normalizeLink = (url) => url;
    md.normalizeLinkText = (text) => text;
    instance = md;
  }
  return instance;
}
