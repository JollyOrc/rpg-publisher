// US-001: the block emitter. Turns the block nodes of a document, a list item
// or a quote into Typst. Pure: no Obsidian, Node, or I/O imports.
//
// Layout (measured with the compiler, probes s23, s24, s25; US-001 AC-5b, AC-6b,
// AC-7b): blocks of one level are separated by one blank line; item content is
// indented by the width of its marker and quote content by 2; the first block of
// an item is on the marker line; a list that directly follows a paragraph inside
// an item or a quote starts on the next line. Code goes through rawBlock and is
// never escaped; Typst removes the indentation relative to the fence, so code
// text stays exact.
//
// Transforms used (shared-utility register): rawBlock; escapeMarkup, wrapEmphasis,
// rawInline and callSeparator through emitInline.
import type {AssetResolver} from '../assets';
import type {DetailsModel} from '../details/model';
import type {StatblockModel} from '../entries/model';
import {
  EMPTY_GLOSSARY_PLAN,
  ENCOUNTER_BLOCK_LANG,
  findCallout,
  flattenLinks,
  keepLinks,
  type GlossaryPlan,
  type KeepRegion,
} from '../markers';
import {indexHeadings, parseInline, visibleText} from '../parse';
import type {BlockNode, HeadingIndex, HeadingInfo, InlineNode} from '../parse';
import {
  createCalloutRecorder,
  emitCallout,
  type CalloutRecorder,
} from './callout';
import type {EmitContext} from './context';
import {
  emitMatterHeading,
  emitMatterSubHeading,
  emitTermAlone,
  emitTermRunIn,
  emitUnlistedHeading,
  emitUnnumberedHeading,
} from './glossary';
import {
  openerLines,
  quickReferenceText,
  type EntryLayoutEnv,
  type EntryLayoutInfo,
} from './entry-chapters';
import {
  statblockCall,
  statblockData,
  wrapBlocks,
  type StatblockWriter,
  type WrapBlock,
} from './entry';
import {
  detailsCall,
  type DetailsLookValues,
  type DetailsWriter,
} from './details';
import {escapeMarkup} from './escape-markup';
import {hasFootnotes, Notes} from './footnote';
import type {PageRefEnv} from './page-refs';
import {
  emitInline,
  isImageNode,
  type InlineFit,
  type InlineOptions,
  type LinkEnv,
  type Where,
} from './inline';
import {
  dropCapCall,
  dropCapOpenings,
  splitInitial,
  type DropCaps,
} from './drop-cap';
import {
  columnRanges,
  stretchText,
  type ColumnRange,
  type StretchPart,
} from './columns';
import {
  breakLines,
  keepBreakBeforeLine,
  mergeRules,
  ruleOf,
  type BreakOptions,
} from './breaks';
import type {BreakRule, ImageKinds} from '../layout/page-setup';
import {stickFirstFitProbe, type PlaceEnv} from './image';
import {ptLength} from './length';
import {KEEP_PRE_LABEL} from './fit-label';
import {rawBlock} from './raw';
import {typstString} from './typst-string';
import {emitTable} from './table';
import {TaskMarkers, type FontInfo} from './tasks';

export type {
  EntryLayoutEnv,
  EntryLayoutInfo,
  QuickReference,
  QuickRow,
} from './entry-chapters';

/** What every block of one export shares (US-002, US-004, US-005). */
interface BlockEnv {
  spreadTables?: ReadonlyMap<BlockNode, number>;
  spreadWidth?: number;
  headings: HeadingIndex;
  links: LinkEnv;
  notes: Notes;
  tasks: TaskMarkers;
  assets: AssetResolver | undefined;
  /** `'footnote'` inside the body of a footnote definition. */
  where: Where;
  /** The mark that starts a block of the line map (US-015 AC-8). */
  mark: Mark;
  /** US-016: resolves callout types and records the used styles. */
  callouts: CalloutRecorder;
  /** US-017: the roles of the top-level headings under a heading rule. */
  glossary: GlossaryPlan;
  /** US-018 AC-2: page numbers after links; undefined when they are off. */
  pageRefs: Omit<PageRefEnv, 'inExplanation'> | undefined;
  /** US-018 AC-2: the blocks are inside a glossary term's explanation. */
  inExplanation: boolean;
  /** US-025: the break rules; undefined when no level breaks. */
  breaks: BreakOptions | undefined;
  /** US-026 AC-2: headings written as their label marker only. */
  hidden: ReadonlySet<BlockNode>;
  /** US-022 AC-4: headings of book matter, written without a number. */
  unnumbered: ReadonlySet<BlockNode>;
  /** US-022 AC-4 (#92): sub-headings inside book matter: no number, no contents entry. */
  matterSub: ReadonlySet<BlockNode>;
  /** US-026 AC-3 to AC-6: the book's page lines; undefined without parts. */
  book: BookLines | undefined;
  /** US-027 AC-3: nested headings are kept out of the contents. */
  unlistNested: boolean;
  /** US-028: the image fit; undefined when the rule is off or in a footnote. */
  fit: BlockFit | undefined;
  /**
   * US-016 AC-14b (#116): set for the box of a pair (`keepWithPrevious`,
   * RPG Publisher US-017), which already keeps its title, picture and
   * paragraph together; its first picture is not written as a sticky chain.
   */
  noTitleStick?: boolean;
  /** RPG Publisher US-019: the placing of pictures; undefined where a placement has no effect. */
  place: BlockPlace | undefined;
  /** US-030: the statblocks of the entry headings; undefined without any. */
  statblocks: StatblockEnv | undefined;
  /** US-038: the detail rows of the headings; undefined without any. */
  details: DetailsEnv | undefined;
  /** US-043: the call of each encounter block's marker; undefined without any. */
  encounters: ReadonlyMap<BlockNode, string> | undefined;
  /** US-031: the entry layout; undefined when no chapter places an entry. */
  entryLayout: EntryLayoutEnv | undefined;
  /** US-031 AC-11, AC-12: the heading of the chapter entry being written. */
  entryHeading: BlockNode | null;
  /** US-052 AC-1 to AC-3 (#226): the keep regions; top level of the body only. */
  keeps: readonly KeepRegion[];
  /** US-052 AC-5 (#227): facing pages on; the keep records carry it. */
  facingPages: boolean;
  /** RPG Publisher US-018 AC-1: the headings that open a column section → their marker's line. */
  columns: ReadonlyMap<BlockNode, number>;
  /** RPG Publisher US-021 AC-2: the mark after an H1, by the heading's line. */
  chapterMarks: ReadonlyMap<number, string>;
  /** RPG Publisher US-021 AC-5: the drop caps and the paragraphs that may take one. */
  dropCaps: (DropCaps & {openings: ReadonlySet<BlockNode>}) | undefined;
  /** RPG Publisher US-021 AC-5: the blocks are a kept passage inside a column. */
  inColumn: boolean;
}

/** US-031 AC-12: lists of up to this many items are never broken (D26). */
export const LIST_KEEP_ITEMS = 10;

/**
 * US-031 | AC-12 (D26): a list inside an entry: up to 10 items in one
 * unbreakable block; a longer one as three parts — the first two items
 * sticky to the rest, the middle free to break, the last two unbreakable —
 * so a break leaves at least two items on each side.
 */
function keptList(items: readonly string[]): string {
  const part = (list: readonly string[], opts: string): string =>
    `#block(${opts})[\n${indent(list.join('\n'), 2)}\n]`;
  if (items.length <= LIST_KEEP_ITEMS)
    return part(items, 'breakable: false, width: 100%');
  return [
    part(
      items.slice(0, 2),
      'breakable: false, sticky: true, width: 100%, below: 0.65em',
    ),
    part(items.slice(2, -2), 'width: 100%, above: 0.65em, below: 0.65em'),
    part(items.slice(-2), 'breakable: false, width: 100%, above: 0.65em'),
  ].join('\n');
}

/**
 * US-031 | AC-5 to AC-10, AC-14: the call that places one run of chapter
 * entries (`o2t-entries`, breaks.ts): per entry its heading text, layout,
 * replacement, illustration, the head (heading and statblock), the body and
 * the body's top-level blocks (the portrait split).
 */
function entriesCall(
  run: readonly {
    info: EntryLayoutInfo;
    head: string;
    sb: string | null;
    body: WrapBlock[];
  }[],
  layout: EntryLayoutEnv,
  then: {opener: boolean; left: boolean; closes: boolean},
): string {
  const content = (text: string): string =>
    text === '' ? '[]' : `[\n${indent(text, 4)}\n  ]`;
  const str = (v: string | null): string =>
    v === null ? 'none' : typstString(v);
  const entries = run.map(({info, head, sb, body}) => {
    const img =
      info.image === null
        ? 'none'
        : `(path: ${typstString(info.image.path)}, w: ${info.image.width}, h: ${info.image.height}, credit: ${
            info.image.credit === null
              ? 'none'
              : `[${escapeMarkup(info.image.credit, {atBlockStart: true})}]`
          }, min: ${info.image.min}, kind: ${
            info.image.kind === null ? 'none' : typstString(info.image.kind)
          }, minOf: "${info.image.minOf}")`;
    return [
      `  (heading: ${typstString(info.text)}, layout: ${typstString(info.layout)}, chosen: ${info.auto}, line: ${info.line}, asked: ${str(info.asked)}, reason: ${str(info.reason)}, img: ${img}, orient: ${
        info.image === null
          ? 'none'
          : info.image.width >= info.image.height
            ? '"landscape"'
            : '"portrait"'
      },`,
      `  head: ${content(head)},`,
      // US-030 AC-16a (#139): the statblock and the body as blocks with
      // kinds; the layout wraps the body around the statblock.
      `  sb: ${sb ?? 'none'},`,
      `  blocks: ${wrapBlocks(body)}),`,
    ].join('\n');
  });
  // US-033 AC-1, AC-4: the end of the section's intro, before its entries.
  const intro = run[0]?.info.opensSection != null ? '#o2t-section-end()\n' : '';
  return `${intro}#o2t-entries((\n${entries.join('\n')}\n), next-opener: ${then.opener}, next-left: ${then.left}, closes: ${then.closes}, tw: ${layout.textWidth}mm, th: ${layout.textHeight}mm, top: ${layout.marginTop}mm, facing: ${layout.facingPages}, full-header: ${layout.fullImageHeader}, full-off: o2t-full-off${layout.entriesMark === true ? ', entries-end: true' : ''}, min-scale: ${layout.minScale}, min-dpi: ${layout.minDpi}, narrow: ${layout.narrow})`;
}

/** US-030 AC-10, AC-16: what the emitter needs to write statblocks. */
export interface StatblockEnv {
  /** The model of each entry heading that gets a statblock. */
  models: ReadonlyMap<BlockNode, StatblockModel & {line: number}>;
  /** The look (`statblockLook`). */
  look: string;
  /**
   * RPG Publisher US-008 AC-9: the page's text height in mm when the preset
   * uses US-008's keys (the extended data is written), else null.
   */
  room: number | null;
  /** The Typst path of a track icon, or null when it is missing. */
  icon: (path: string, line: number) => string | null;
  /** Called for every call written (the prelude gets the helper). */
  written: () => void;
}

/** US-038 AC-7: what the emitter needs to write detail rows. */
export interface DetailsEnv {
  /** The model of each heading that gets a row (`text`: the heading's text). */
  rows: ReadonlyMap<BlockNode, DetailsModel & {line: number}>;
  /** The look (`detailsLookValues`). */
  look: DetailsLookValues;
  /** The Typst path of an icon, or null when it is missing. */
  icon: (path: string, line: number) => string | null;
  /** Called for every row written (the prelude gets the helpers). */
  written: () => void;
}

/** US-030 AC-16: the minimum words of an opening paragraph (G0-C8). */
export const LEDE_MIN_WORDS = 10;

/**
 * US-030 | AC-16: the kind of a first block that is not an opening
 * paragraph, as the warning names it; null for a plain paragraph.
 */
function ledeKind(block: BlockNode): string | null {
  switch (block.kind) {
    case 'paragraph': {
      const shown = block.children.filter(
        (n) =>
          !(n.kind === 'text' && n.value.trim() === '') &&
          n.kind !== 'softbreak' &&
          n.kind !== 'break',
      );
      return shown.length > 0 && shown.every((n) => isImageNode(n))
        ? 'image'
        : null;
    }
    case 'list':
      return 'list';
    case 'blockquote':
      return findCallout(block) === null ? 'quote' : 'callout';
    case 'heading':
      return 'heading';
    case 'table':
      return 'table';
    case 'code':
      return 'code';
    case 'thematic-break':
      return 'rule';
    default:
      return 'html';
  }
}

/**
 * US-030 | AC-16a (#139): what the wrap may do with a block of an entry's
 * body: a plain paragraph may be split (`par`; one of images only is a
 * `block`), a heading is sticky (`heading`), a nested entry's heading is
 * never set beside the statblock (`entry`), anything else is kept whole.
 */
function wrapKind(block: BlockNode, env: BlockEnv): WrapBlock['kind'] {
  if (block.kind === 'paragraph')
    return ledeKind(block) === null ? 'par' : 'block';
  if (block.kind === 'heading')
    return env.statblocks?.models.has(block) === true ? 'entry' : 'heading';
  return 'block';
}

/** US-028 AC-3, AC-6: a reserve with its pt and em parts kept apart. */
interface Reserve {
  pt: number;
  em: number;
}

/**
 * US-028 | AC-2, AC-3, AC-6: the image fit of a level of blocks. `reserve`
 * is null at the top level (floats allowed, unless the block is in
 * `noFloat`), the sum of the enclosing containers' reserves inside them.
 */
interface BlockFit {
  min: number;
  sides: boolean;
  /** US-048 #211: the preset `images.kinds`, to resolve `kind <name>` per picture. */
  kinds?: ImageKinds;
  /** Top-level blocks whose images never float (the back notes, decision 7). */
  noFloat: ReadonlySet<BlockNode>;
  /** US-031 AC-13: top-level blocks whose images are written without fit. */
  plain?: ReadonlySet<BlockNode>;
  reserve: Reserve | null;
}

/** RPG Publisher US-019 AC-1, AC-10: the placing of the body's pictures. */
interface BlockPlace extends PlaceEnv {
  /** Top-level blocks whose images are not placed (back notes, entry bodies). */
  never: ReadonlySet<BlockNode>;
}

/**
 * RPG Publisher US-019 | AC-1, AC-10, AC-12 (D7): the placing of the pictures
 * of one paragraph. `atTop`: the paragraph is a top-level block of the body.
 * One that is itself a block of a keep region gets `kept`, so a placement is
 * dropped with its warning. Undefined, so without effect, for every other
 * paragraph (in a container, a note, an entry) and for the `never` blocks.
 */
function placeEnvOf(
  env: BlockEnv,
  block: BlockNode,
  atTop: boolean,
): PlaceEnv | undefined {
  if (env.place === undefined || env.place.never.has(block)) return undefined;
  if (atTop) return env.place;
  return env.keeps.some((region) => region.blocks.includes(block))
    ? {...env.place, kept: true}
    : undefined;
}

const NO_RESERVE: Reserve = {pt: 0, em: 0};

/**
 * US-028 | AC-6: the measured reserve of a quote (`#quote(block: true)`):
 * 2.4 em held at text sizes 9, 11, 14 pt and block spacings 0.6 em and 2 em
 * (2026-10-28, 2026-10-29); why is not verified (SCAR-024).
 */
const QUOTE_RESERVE: Reserve = {pt: 0, em: 2.4};

/** A sum of reserves without the noise of binary fractions (4 decimals). */
const round = (n: number): number => Number(n.toFixed(4));

/**
 * US-028 | AC-3: a reserve as written: the pt part, then the em part, a zero
 * part left out, `0pt` when both are zero (`8.75pt + 2.4em`, `17.5pt`,
 * `4.8em`).
 */
function reserveText(reserve: Reserve): string {
  const parts: string[] = [];
  if (reserve.pt !== 0) parts.push(ptLength(reserve.pt));
  if (reserve.em !== 0) parts.push(`${reserve.em}em`);
  return parts.length === 0 ? '0pt' : parts.join(' + ');
}

/**
 * US-028 | AC-6 (decision 3): the environment inside a container (callout,
 * quote, list item): floats off, the container's reserve added to the
 * enclosing ones, pt and em apart. Unchanged without the rule.
 */
function within(env: BlockEnv, add: Reserve): BlockEnv {
  if (env.fit === undefined) return env;
  const outer = env.fit.reserve ?? NO_RESERVE;
  return {
    ...env,
    fit: {
      ...env.fit,
      reserve: {pt: round(outer.pt + add.pt), em: round(outer.em + add.em)},
    },
  };
}

/**
 * US-028 | AC-2 to AC-4, AC-6 (decisions 5, 7): the fit of the images of one
 * paragraph: at the top level they may float, except in `noFloat` (written
 * `floats: false, reserve: 0pt`); in a container never, with the summed
 * reserve. `breakAfter` (top level only) keeps the paragraph's last image
 * from floating before a written page break.
 */
function fitOf(
  env: BlockEnv,
  block: BlockNode,
  breakAfter: boolean,
): InlineFit | undefined {
  if (env.fit === undefined) return undefined;
  const reserve =
    env.fit.reserve ?? (env.fit.noFloat.has(block) ? NO_RESERVE : null);
  return {
    min: env.fit.min,
    sides: env.fit.sides,
    kinds: env.fit.kinds,
    floats: reserve === null,
    reserve: reserve === null ? null : reserveText(reserve),
    breakAfter: reserve === null && breakAfter,
  };
}

/**
 * US-026 | AC-3 to AC-6: The lines the book parts put between top-level
 * blocks (written by `breaks.ts`, placed by the conversion).
 */
export interface BookLines {
  /** Lines in front of a top-level block (a part's or the first chapter's heading). */
  before: ReadonlyMap<BlockNode, string>;
  /** Lines after the last top-level block, or null. */
  end: string | null;
  /**
   * Top-level headings that never get a US-025 break: the part headings
   * (their pages are set by AC-3, AC-5) and the first chapter (its rule
   * replaces the `h1` rule, AC-3).
   */
  noBreak: ReadonlySet<BlockNode>;
}

type Mark = (line: number) => string;
const NO_MARK: Mark = () => '';

/** `text` with the mark of `line` in front; an empty text stays empty. */
const marked = (env: BlockEnv, line: number, text: string): string =>
  text === '' ? text : env.mark(line) + text;

/** The options every `emitInline` call of a block gets. */
const inlineOf = (env: BlockEnv): InlineOptions => ({
  links: env.links,
  notes: env.notes,
  assets: env.assets,
  where: env.where,
  pageRefs:
    env.pageRefs === undefined
      ? undefined
      : {...env.pageRefs, inExplanation: env.inExplanation},
});

/** What a rendered block is, for the separator that precedes the next block. */
type Kind = 'paragraph' | 'list' | 'other';
interface Piece {
  text: string;
  kind: Kind;
  /**
   * US-030 AC-16a (#139): the statblock data of a chapter entry's heading,
   * handed to the layout (`o2t-entries`), which wraps the body around it.
   */
  sb?: string;
  spread?: string;
  footnoteBlocks?: BodyRange[];
  repairHeading?: boolean;
  /**
   * RPG Publisher US-021 AC-9 (#100): lines of the piece after the heading's
   * own line (its marginalia mark); 0 when absent.
   */
  repairTrail?: number;
  strandedHeading?: HeadingInfo;
}

/** RPG Publisher US-021 AC-9 (#100): a marginalia mark on a line of its own at the end of `text`. */
const TRAILING_MARGINALIA = /\n#metadata\([^\n]*\) <o2t-marginalia>$/;

/** One-based, inclusive line range in the emitted body. */
export interface BodyRange {
  first: number;
  last: number;
  stranded?: {line: number; title: string; label: string; paragraph: number};
}

/** Indents every non-empty line by `n` blanks; empty lines stay empty. */
function indent(text: string, n: number): string {
  const pad = ' '.repeat(n);
  return text
    .split('\n')
    .map((line) => (line === '' ? line : pad + line))
    .join('\n');
}

/** Reports a node that no emitter converts yet (US-015 AC-12). */
function unsupported(ctx: EmitContext, kind: string, line: number): void {
  ctx.warn(
    'NODE_UNSUPPORTED',
    `No emitter for ${kind}; its text is kept`,
    line,
  );
}

/**
 * US-003 AC-1d: takes the images out of the inline nodes of a heading (also
 * from marks and links) and returns what is left, with the blanks that stood
 * around an image collapsed. Marks that become empty are dropped.
 */
function stripImages(
  nodes: readonly InlineNode[],
  found: InlineNode[],
): InlineNode[] {
  const out: InlineNode[] = [];
  let dropped = false;
  for (const node of nodes) {
    if (isImageNode(node)) {
      found.push(node);
      dropped = true;
      continue;
    }
    let kept: InlineNode = node;
    if ('children' in node && Array.isArray(node.children)) {
      const before = found.length;
      const children = stripImages(node.children, found);
      if (found.length > before && children.length === 0) {
        dropped = true;
        continue;
      }
      kept = {...node, children};
    }
    const last = out.at(-1);
    if (
      dropped &&
      kept.kind === 'text' &&
      last?.kind === 'text' &&
      /\s$/.test(last.value)
    ) {
      kept = {...kept, value: kept.value.replace(/^\s+/, '')};
    }
    dropped = false;
    out.push(kept);
  }
  return out;
}

const TAG = /<!--[\s\S]*?-->|<\/?[A-Za-z][^>]*>/g;

/**
 * US-001 AC-9d: the inline nodes of an HTML block. Text lines become text and
 * soft breaks, tags and comments become the nodes the parser gives for inline
 * HTML, each with the line it starts on.
 */
function htmlNodes(value: string, firstLine: number): InlineNode[] {
  const nodes: InlineNode[] = [];
  let line = firstLine;
  const text = (chunk: string): void => {
    chunk.split('\n').forEach((part, i) => {
      if (i > 0) {
        nodes.push({kind: 'softbreak', line});
        line += 1;
      }
      if (part !== '') nodes.push({kind: 'text', line, value: part});
    });
  };
  let last = 0;
  for (const match of value.matchAll(TAG)) {
    const raw = match[0];
    text(value.slice(last, match.index));
    if (raw.startsWith('<!--')) {
      nodes.push({kind: 'comment', line, value: raw});
    } else {
      const name = /^<\/?([A-Za-z][A-Za-z0-9-]*)/.exec(raw)?.[1] ?? '';
      nodes.push({
        kind: 'html-inline',
        line,
        name: name.toLowerCase(),
        closing: raw.startsWith('</'),
        value: raw,
      });
    }
    line += raw.split('\n').length - 1;
    last = match.index + raw.length;
  }
  text(value.slice(last));
  return nodes;
}

/**
 * AC-12: an emitted prefix (including a page break) interrupts adjacency.
 * The first line is relative to the piece, including any such prefix.
 */
export function strandedHeadingPair(
  heading: Pick<HeadingInfo, 'line' | 'text' | 'label'> | undefined,
  kind: Kind,
  first: number,
  paragraph: number,
): Pick<BodyRange, 'stranded'> {
  if (heading === undefined || kind !== 'paragraph' || first !== 1) return {};
  return {
    stranded: {
      line: heading.line,
      title: heading.text,
      label: heading.label,
      paragraph,
    },
  };
}

/** Joins non-empty pieces; see AC-1d and AC-5b for the separators. */
function join(
  pieces: readonly Piece[],
  nested: boolean,
  footnoteBlocks?: BodyRange[],
): string {
  let out = '';
  let previous: Piece | undefined;
  let nextLine = 1;
  let heading: number | undefined;
  for (const piece of pieces) {
    if (piece.text === '') continue;
    if (previous !== undefined) {
      const tight =
        nested && previous.kind === 'paragraph' && piece.kind === 'list';
      out += tight ? '\n' : '\n\n';
      nextLine += tight ? 1 : 2;
    }
    if (footnoteBlocks !== undefined) {
      for (const block of piece.footnoteBlocks ?? []) {
        footnoteBlocks.push({
          first:
            block.first === 1 && heading !== undefined
              ? heading
              : nextLine + block.first - 1,
          last: nextLine + block.last - 1,
          ...strandedHeadingPair(
            previous?.strandedHeading,
            piece.kind,
            block.first,
            nextLine,
          ),
        });
      }
      const lineCount = piece.text.split('\n').length;
      heading = piece.repairHeading
        ? nextLine + lineCount - 1 - (piece.repairTrail ?? 0)
        : undefined;
      nextLine += lineCount - 1;
    }
    out += piece.text;
    previous = piece;
  }
  return out;
}

/** One list: marker, first block on the marker line, the rest indented. */
function renderList(
  list: Extract<BlockNode, {kind: 'list'}>,
  ctx: EmitContext,
  env: BlockEnv,
): string {
  return listItems(list, ctx, env).join('\n');
}

/** The items of one list, each with its marker (US-031 AC-12 splits them). */
function listItems(
  list: Extract<BlockNode, {kind: 'list'}>,
  ctx: EmitContext,
  env: BlockEnv,
): string[] {
  return list.children.map((item, index) => {
    const lead =
      item.checked === null
        ? undefined
        : env.tasks.marker(item.checked, item.line);
    const marker = list.ordered ? `${(list.start ?? 1) + index}. ` : '- ';
    // US-028 AC-6: a list item reserves nothing; its images never float.
    const body = renderBlocks(
      item.children,
      ctx,
      true,
      within(env, NO_RESERVE),
      lead,
    );
    const at = env.mark(item.line);
    if (body === '') return at + marker.trimEnd();
    return at + marker + indent(body, marker.length).slice(marker.length);
  });
}

/** A row of a table as text: the cells separated by ` | ` (AC-16). */
function rowText(
  row: Extract<BlockNode, {kind: 'row'}>,
  ctx: EmitContext,
  env: BlockEnv,
): string {
  return row.children
    .map((cell) => emitInline(cell.children, ctx, inlineOf(env)))
    .join(' | ');
}

/**
 * US-001 AC-1d, AC-5b, AC-6b, AC-7b, AC-8, AC-9d, AC-15b, AC-16: renders one
 * level of blocks. `nested` is true inside a list item or a quote, where a list
 * directly after a paragraph is not separated by a blank line.
 * `keptTop` (US-053 AC-19, #96): the blocks are those of a keep region, written
 * inside its wrapper as `nested` but still top-level blocks of the book, so
 * their headings are numbered and listed as without the marker.
 */
function renderBlocks(
  blocks: readonly BlockNode[],
  ctx: EmitContext,
  nested: boolean,
  outer: BlockEnv,
  lead?: string,
  keptTop = false,
  footnoteBlocks?: BodyRange[],
): string {
  return join(
    renderPieces(
      blocks,
      ctx,
      nested,
      outer,
      lead,
      keptTop,
      footnoteBlocks !== undefined,
    ),
    nested,
    footnoteBlocks,
  );
}

/**
 * US-031 | AC-5 to AC-10: the runs of chapter entries among the top-level
 * blocks: each run (consecutive entries; a section heading or other text
 * ends it) is written as one `o2t-entries` call at its first block.
 */
function entryRuns(
  blocks: readonly BlockNode[],
  ctx: EmitContext,
  env: BlockEnv,
): {at: Map<number, string>; covered: Set<number>} {
  const at = new Map<number, string>();
  const covered = new Set<number>();
  const layout = env.entryLayout;
  if (layout === undefined) return {at, covered};
  const isChapterEntry = (block: BlockNode | undefined): boolean =>
    block !== undefined &&
    block.kind === 'heading' &&
    layout.entries.get(block)?.inline === false;
  let i = 0;
  while (i < blocks.length) {
    if (!isChapterEntry(blocks[i])) {
      i++;
      continue;
    }
    const start = i;
    const run: {
      info: EntryLayoutInfo;
      head: string;
      sb: string | null;
      body: WrapBlock[];
    }[] = [];
    while (isChapterEntry(blocks[i])) {
      const heading = blocks[i] as Extract<BlockNode, {kind: 'heading'}>;
      let j = i + 1;
      while (
        j < blocks.length &&
        !(
          blocks[j]?.kind === 'heading' &&
          (blocks[j] as {depth: number}).depth <= heading.depth
        )
      )
        j++;
      const pieces = renderPieces(blocks.slice(i, j), ctx, false, {
        ...env,
        entryHeading: heading,
        fit: undefined,
      });
      const [head, ...rest] = pieces;
      const nodes = blocks.slice(i + 1, j);
      run.push({
        info: layout.entries.get(heading) as EntryLayoutInfo,
        head: head?.text ?? '',
        sb: head?.sb ?? null,
        body: rest
          .map((p, k) => ({
            kind: wrapKind(nodes[k] as BlockNode, env),
            body: p.text,
          }))
          .filter((b) => b.body !== ''),
      });
      for (let k = i; k < j; k++) covered.add(k);
      i = j;
    }
    // US-033 AC-3: a section opener after the run reuses a free right page;
    // AC-7: the run that ends the chapter closes its pages.
    const next = blocks[i];
    const closes = chapterEndsAt(blocks, i, layout);
    at.set(
      start,
      entriesCall(run, layout, {
        // A section or chapter opener writes its own right-page break.
        opener:
          next !== undefined &&
          (layout.sections.has(next) || layout.chapters.has(next)),
        // US-033 AC-9: the quick reference after the chapter's last run.
        left: closes && layout.quick !== null,
        closes,
      }),
    );
  }
  return {at, covered};
}

/**
 * US-033 AC-7: true when the chapter that holds the block before `i` ends at
 * `i` (the next heading of its level or higher, or the end of the blocks).
 */
function chapterEndsAt(
  blocks: readonly BlockNode[],
  i: number,
  layout: EntryLayoutEnv,
): boolean {
  for (let k = i - 1; k >= 0; k--) {
    const b = blocks[k];
    if (b?.kind === 'heading' && layout.chapters.has(b)) {
      const next = blocks[i];
      return (
        next === undefined || (next.kind === 'heading' && next.depth <= b.depth)
      );
    }
  }
  return false;
}

/** US-053 AC-7 and #44: emit the keep probes, wrapper and optional break. */
function keepText(
  inner: string,
  line: number,
  facingPagesAsked: boolean,
  withPrevious: boolean,
  column = false,
): string {
  // RPG Publisher US-018 D2: inside a column stretch "kept together" means
  // one column; the spread rule does not apply and the break is a column
  // break (Typst refuses a page break inside a container).
  const facingPages = facingPagesAsked && !column;
  const spread = facingPages && !withPrevious ? 'true' : 'false';
  // RPG Publisher US-018 D2 (#61): a column region says so, and the keep
  // pass then reads a split into the next column as a crossing.
  const previous =
    (withPrevious ? ', previous: true' : '') + (column ? ', column: true' : '');
  // #62: in a column the records also say where across the page they are,
  // so a region that goes on in the next column is seen even when its end
  // lies lower than its start.
  const across = column ? ', x: here().position().x / 1pt' : '';
  // The fit-helper pattern (image.ts): `#context [#metadata(…) <label>]`
  // — the outer `[...]` is content, the inner `#metadata(…)` a call, and
  // the label attaches in markup mode. A bare `[...]` would print the call
  // as text; a `{ … }` code block rejects the label (M45, 2nd failure).
  // US-053 AC-7b (#235): the records carry `y` (pt from the page top)
  // for the fit test of an unneeded break.
  const rec = (label: string) =>
    `#context [#metadata((line: ${line}, spread: ${spread}${previous}, page: here().page(), y: here().position().y / 1pt${across})) <${label}>]`;
  // US-052 AC-4 (#228): on facing pages the region may flow from the
  // left onto the right page of one spread, so the wrapper is breakable
  // and a forced break before it comes from `o2t-keep-break-before`;
  // without facing pages the wrapper is unbreakable unless dropped.
  // US-053 AC-7: the start and end records are the wrapper's first and
  // last lines, so they read the pages the region is really on. Outside
  // the wrapper (0.26.0) the start record stayed behind when the block
  // moved and the end record was pushed onto the next page after a full
  // one, and their own lines took space — a false KEEP_TOO_LONG (measured
  // at G4 #232, 2026-12-08: region on p. 3, records p. 2 and p. 4).
  // The end record also says whether it lies below the page's bottom
  // margin (`o2t-keep-over`): a region taller than a page runs over the
  // page foot on one page, so its pages alone would not show it.
  const end = `#context [#metadata((line: ${line}, spread: ${spread}, page: here().page(), y: here().position().y / 1pt${across}, over: o2t-keep-over())) <o2t-keep-end>]`;
  const body = `${rec('o2t-keep-start')}\n${inner}\n${end}`;
  const wrap =
    facingPages || withPrevious
      ? `#block(width: 100%)[\n${body}\n]`
      : `#block(breakable: o2t-keep-dropped.contains(${line}), width: 100%)[\n${body}\n]`;
  // US-053 AC-7b (#235): the pre record right before the break line —
  // where the text before the region ends (measured 2026-12-08: it takes
  // no space; without a break it reads the region's own start).
  const brk = column
    ? keepBreakBeforeLine(line, false, true)
    : withPrevious
      ? keepBreakBeforeLine(line, false)
      : facingPages
        ? `#context [#metadata((line: ${line}, ..o2t-keep-pos())) <${KEEP_PRE_LABEL}>]\n${keepBreakBeforeLine(line)}`
        : '';
  return [brk, wrap].filter((part) => part !== '').join('\n');
}

/** The pieces of one level of blocks (`renderBlocks` joins them). */
function renderPieces(
  blocks: readonly BlockNode[],
  ctx: EmitContext,
  nested: boolean,
  outer: BlockEnv,
  lead?: string,
  keptTop = false,
  collectFootnoteBlocks = false,
): Piece[] {
  // US-052 AC-1 to AC-3 (#226): the keep regions at the top level of the
  // body — the region's first block emits the unbreakable wrapper, the rest
  // are covered by it.
  const keepAt = new Map<number, KeepRegion>();
  const keepCovered = new Set<number>();
  // RPG Publisher US-018 AC-1: the column sections of this level of blocks
  // (a marked heading is a top-level block, also of a keep region's blocks).
  const ranges: ColumnRange[] =
    outer.where === 'body' && outer.entryHeading === null
      ? columnRanges(blocks, outer.columns)
      : [];
  // US-018 D2: the keep regions that lie wholly in one section keep within
  // a column (a column break); one that starts in a section and leaves it
  // interrupts the section instead (it is set full width, as before).
  const inColumn = new Set<number>();
  if (!nested && outer.where === 'body' && outer.entryHeading === null) {
    for (const region of outer.keeps) {
      if (region.blocks.length === 0) continue;
      const start = blocks.indexOf(region.blocks[0] as BlockNode);
      if (start < 0) continue;
      keepAt.set(start, region);
      const range = ranges.find((r) => start >= r.from && start < r.to);
      let within = range !== undefined;
      for (const b of region.blocks) {
        const at = blocks.indexOf(b);
        if (at > start) keepCovered.add(at);
        if (range !== undefined && (at < range.from || at >= range.to))
          within = false;
      }
      if (within) inColumn.add(start);
    }
  }
  // US-018 AC-7 (#61): the blocks set inside a column stretch.
  const inSection = (position: number): boolean =>
    ranges.some((r) => position >= r.from && position < r.to);
  // US-025, US-026, US-027: the lines put in front of the top-level blocks
  // of the body and after the last one; US-028 reads them before the blocks
  // are written (a page break after an image's paragraph). Not inside a
  // chapter entry, whose layout writes its own breaks (US-031 AC-16).
  // US-053 AC-8: a heading inside a keep region (not its first block) cannot
  // break there; its break is dropped with one KEEP_BREAK_DROPPED.
  const inKeep = new Set<BlockNode>(
    [...keepCovered].map((at) => blocks[at] as BlockNode),
  );
  const top =
    !nested && outer.where === 'body' && outer.entryHeading === null
      ? topLines(blocks, outer, inKeep)
      : null;
  for (const line of top?.dropped ?? []) {
    ctx.warn(
      'KEEP_BREAK_DROPPED',
      'A page break inside a keep-together region is dropped',
      line,
    );
  }
  // US-031 AC-5 to AC-10: the runs of chapter entries at the top level.
  const runs =
    !nested && outer.where === 'body' && outer.entryHeading === null
      ? entryRuns(blocks, ctx, outer)
      : {at: new Map<number, string>(), covered: new Set<number>()};
  // US-030 AC-16: blocks written beside a statblock, not again in the flow.
  const beside = new Set<number>();
  // US-019 AC-11 (#69): the paragraphs of a column section that hold a
  // placed picture, cut at the picture.
  const splits = new Map<number, readonly Segment[]>();
  const pieces: Piece[] = blocks.map((block, position): Piece => {
    const keep = keepAt.get(position);
    if (keep !== undefined) {
      const line = keep.openLine;
      const [previous, callout] = keep.blocks;
      // US-018 AC-7 (#61): a region kept within a column fits its images
      // to the column, as every block of the section does.
      const held = inColumn.has(position)
        ? {...within(outer, NO_RESERVE), inColumn: true}
        : outer;
      // When both options are enabled, defer the ordinary box keep until
      // the pair has been dropped. The box body is emitted exactly once.
      if (keep.keepCallout && previous !== undefined && callout !== undefined) {
        const paragraph = renderBlocks([previous], ctx, true, held);
        const box = renderBlocks([callout], ctx, true, {
          ...held,
          noTitleStick: true,
        });
        const fallback = keepText(
          '#box-body',
          callout.line,
          outer.facingPages,
          false,
          inColumn.has(position),
        );
        const together = keepText(
          '#intro\n\n#box-body',
          line,
          outer.facingPages,
          true,
          inColumn.has(position),
        );
        return {
          text: `#{
let intro = [
${paragraph}
]
let box-body = [
${box}
]
if o2t-keep-dropped.contains(${line}) [
#intro

${fallback}
] else [
${together}
]
}`,
          kind: 'other',
        };
      }
      const inner = renderBlocks(
        keep.blocks,
        ctx,
        true,
        keep.withPrevious === true ? {...held, noTitleStick: true} : held,
        undefined,
        true,
      );
      return {
        text: keepText(
          inner,
          line,
          outer.facingPages,
          keep.withPrevious === true,
          inColumn.has(position),
        ),
        kind: 'other',
      };
    }
    if (keepCovered.has(position)) return {text: '', kind: 'other'};
    const run = runs.at.get(position);
    if (run !== undefined) return {text: run, kind: 'other'};
    if (runs.covered.has(position)) return {text: '', kind: 'other'};
    if (beside.has(position)) return {text: '', kind: 'other'};
    // US-018 AC-2: a top-level block of a term's explanation, and everything
    // inside it, is in the explanation.
    const inTerm =
      !nested && outer.glossary.explanations.has(block)
        ? {...outer, inExplanation: true}
        : outer;
    // US-031 AC-13 (G0-C5): an entry's body is written without image fit.
    // RPG Publisher US-018 AC-7 (#61): a block of a column section is set
    // inside the stretch's column block, a container: its images are fitted
    // to the column (`layout`) and never float, as in a callout.
    const env =
      !nested && inTerm.fit?.plain?.has(block) === true
        ? {...inTerm, fit: undefined}
        : inSection(position)
          ? within(inTerm, NO_RESERVE)
          : inTerm;
    switch (block.kind) {
      case 'paragraph': {
        // US-017 AC-4: printed by the run-in term before it.
        if (env.glossary.consumed.has(block)) {
          return {text: '', kind: 'paragraph'};
        }
        // US-005 AC-6: the marker of a task item starts its first paragraph.
        const first = lead !== undefined && position === 0;
        // RPG Publisher US-019 AC-1: `top` is null in containers, kept
        // passages, notes and entry bodies.
        let place = placeEnvOf(env, block, top !== null);
        // AC-11 (#69): in a column section the pictures that really are
        // placed are collected, to interrupt the section at them.
        const calls: string[] = [];
        if (place !== undefined && place.kept !== true && inSection(position)) {
          place = {...place, calls};
        }
        // RPG Publisher US-021 AC-5: an opening holds no picture, so none of
        // the options below would have an effect on it.
        const opening = env.dropCaps?.openings.has(block)
          ? splitInitial(block.children)
          : null;
        if (env.dropCaps !== undefined && opening !== null) {
          ctx.markDropCapPlaced();
          const {width, columnWidth} = env.dropCaps;
          const call = dropCapCall(
            env.inColumn || inSection(position) ? columnWidth : width,
            opening.cap,
            emitInline(opening.rest, ctx, {
              ...inlineOf(env),
              atBlockStart: true,
            }),
          );
          return {text: marked(env, block.line, call), kind: 'paragraph'};
        }
        const text = emitInline(block.children, ctx, {
          ...inlineOf(env),
          atBlockStart: !first,
          // US-028 AC-2: the paragraph's own images follow the rule.
          fit: fitOf(
            env,
            block,
            top !== null && pageBreakAfter(blocks, position, top),
          ),
          place,
        });
        const joined = first ? [lead, text].filter((p) => p !== '') : [text];
        const segments = splitAtPlaced(text, calls);
        if (segments !== null) {
          splits.set(position, markFirstText(segments, env.mark(block.line)));
        }
        return {
          text: marked(env, block.line, joined.join(' ')),
          kind: 'paragraph',
        };
      }
      case 'heading': {
        if (env.where === 'footnote') {
          // US-005 AC-4d: a heading in a note is a plain paragraph.
          const text = emitInline(block.children, ctx, {
            ...inlineOf(env),
            breaks: 'space',
          });
          return {text, kind: 'paragraph'};
        }
        // US-003 AC-1d: an image is not part of the heading line.
        const images: InlineNode[] = [];
        const children =
          env.assets === undefined
            ? block.children
            : stripImages(block.children, images);
        // US-017 AC-4, AC-14: a term and a heading inside a term start a
        // content block, so their text is escaped at block start.
        const role = env.glossary.roles.get(block);
        // US-022 AC-4: a glossary or printed colophon heading has no number
        // (never a term or a heading inside one, never nested).
        // US-053 AC-19 (#96): the blocks of a keep region are top-level blocks
        // written inside the wrapper (`keptTop`), not nested ones.
        const topLevel = !nested || keptTop;
        const matter =
          topLevel && role === undefined && env.unnumbered.has(block);
        // US-022 AC-4 (#92): a sub-heading of a colophon or back-notes section.
        const matterSub =
          topLevel && role === undefined && env.matterSub.has(block);
        // US-027 AC-3 (decision 4): with the contents on, a heading in a
        // callout, quote or list item is a `#heading(…)` call, too.
        const unlisted = !topLevel && env.unlistNested && role === undefined;
        // US-002: the children go through emitInline even for an empty heading,
        // so that a comment in it is still counted.
        let text = emitInline(children, ctx, {
          ...inlineOf(env),
          atBlockStart: role !== undefined || unlisted || matter || matterSub,
          breaks: 'space',
          where: 'heading',
        });
        if (images.length > 0) text = text.trim();
        const figures = images.map((image) => {
          ctx.warn(
            'IMAGE_IN_HEADING',
            'Image in a heading placed after the heading',
            image.line,
          );
          return emitInline([image], ctx, inlineOf(env));
        });
        const info = env.headings.byNode.get(block);
        if (info === undefined) {
          ctx.warn('HEADING_EMPTY', 'Empty heading omitted', block.line);
          return {text: figures.join('\n\n'), kind: 'other'};
        }
        if (info.skippedFrom !== null) {
          ctx.warn(
            'HEADING_LEVEL_SKIPPED',
            `Heading level jumps from ${info.skippedFrom} to ${info.depth}`,
            block.line,
          );
        }
        // RPG Publisher US-021 AC-2: directly under the heading line, so that
        // nothing comes between them; also under a hidden heading.
        const chapterMark = env.chapterMarks.get(block.line);
        const withMark = (text: string): string =>
          chapterMark === undefined ? text : `${text}\n${chapterMark}`;
        // US-026 AC-2: a hidden part heading keeps its label for links and
        // page references; nothing is printed.
        if (env.hidden.has(block)) {
          return {
            text: [
              withMark(`#metadata(none) <${info.label}>`),
              ...figures,
            ].join('\n\n'),
            kind: 'other',
          };
        }
        let line: string;
        if (role?.kind === 'term') {
          // US-017 AC-4, AC-5: the paragraph after a run-in term is emitted
          // here, as at the start of a paragraph; the loop skips it.
          line =
            role.runIn === null
              ? emitTermAlone(text, info.label)
              : emitTermRunIn(
                  text,
                  info.label,
                  // US-018 AC-2: the run-in paragraph is in the explanation.
                  emitInline(role.runIn.children, ctx, {
                    ...inlineOf({...env, inExplanation: true}),
                    atBlockStart: true,
                  }),
                );
        } else if (role?.kind === 'in-term') {
          line = emitUnnumberedHeading(block.depth, text, info.label);
        } else if (matter) {
          line = emitMatterHeading(block.depth, text, info.label);
        } else if (matterSub) {
          line = emitMatterSubHeading(block.depth, text, info.label);
        } else if (
          unlisted ||
          // US-033 AC-6: with an entries chapter the outline has no depth;
          // headings deeper than `toc.depth` that are not entries are unlisted.
          (env.entryLayout !== undefined &&
            env.entryLayout.tocDepth > 0 &&
            block.depth > env.entryLayout.tocDepth &&
            !env.entryLayout.entries.has(block))
        ) {
          line = emitUnlistedHeading(block.depth, text, info.label);
        } else if (env.entryHeading !== null && block !== env.entryHeading) {
          // US-031 AC-11: a heading inside a chapter entry: small, no
          // number, not in the contents or the bookmarks, no page break.
          line = `#heading(level: ${block.depth}, outlined: false, bookmarked: false, numbering: none)[${text}] <${info.label}>`;
        } else {
          line = ['='.repeat(block.depth), text, `<${info.label}>`]
            .filter((part) => part !== '')
            .join(' ');
        }
        // US-030 AC-10, AC-16, AC-16a (#139): an entry's statblock right
        // after its heading, the body wrapped around it.
        const model = env.statblocks?.models.get(block);
        let call: string | null = null;
        let sb: string | undefined;
        if (model !== undefined && env.statblocks !== undefined) {
          const sbEnv = env.statblocks;
          let next = position + 1;
          while (
            blocks[next]?.kind === 'comment' ||
            blocks[next]?.kind === 'footnote-def'
          )
            next++;
          const first = blocks[next];
          const nested =
            first?.kind === 'heading' && env.statblocks.models.has(first);
          if (first !== undefined && !nested) {
            const kind = ledeKind(first);
            const name = `"${model.band}"`;
            if (kind !== null) {
              ctx.warn(
                'ENTRY_NO_LEDE',
                `${name}: starts with ${kind}`,
                model.line,
              );
            } else if (first.kind === 'paragraph') {
              const words = visibleText(first.children)
                .split(/\s+/)
                .filter((w) => w !== '').length;
              if (words < LEDE_MIN_WORDS)
                ctx.warn(
                  'ENTRY_LEDE_SHORT',
                  `${name}: ${words} words`,
                  model.line,
                );
            }
          }
          const writer: StatblockWriter = {
            content: (value) =>
              emitInline(flattenLinks(parseInline(value, model.line)), ctx, {
                ...inlineOf(env),
                atBlockStart: true,
                breaks: 'space',
              }),
            icon: (path) => sbEnv.icon(path, model.line),
          };
          // RPG Publisher US-008: the extended data, with the US-008 keys.
          const ext =
            sbEnv.room === null
              ? undefined
              : {room: sbEnv.room, line: model.line};
          if (env.entryHeading === block) {
            // A chapter entry: the layout wraps its body (o2t-entries).
            sb = statblockData(model, sbEnv.look, writer, ext);
          } else {
            // AC-16b: an entry outside the chapters or nested wraps its body
            // in the flow, up to a nested entry or a heading of its level or
            // higher; outside a chapter also up to a block with a written
            // page break (US-025, US-026) and, with US-028's fit on, up to a
            // paragraph with an image (US-028 places it in the flow).
            const gathered: WrapBlock[] = [];
            for (let k = position + 1; k < blocks.length; k++) {
              const b = blocks[k] as BlockNode;
              if (
                b.kind === 'heading' &&
                (b.depth <= block.depth || sbEnv.models.has(b))
              )
                break;
              if (top !== null && top.before[k] !== undefined) break;
              if (
                !nested &&
                env.fit !== undefined &&
                b.kind === 'paragraph' &&
                b.children.some((n) => isImageNode(n))
              )
                break;
              // RPG Publisher US-019 AC-10: no placement beside a statblock.
              const text =
                renderPieces([b], ctx, nested, {...env, place: undefined})[0]
                  ?.text ?? '';
              beside.add(k);
              if (text !== '')
                gathered.push({kind: wrapKind(b, env), body: text});
            }
            call = statblockCall(model, sbEnv.look, writer, gathered, ext);
          }
          sbEnv.written();
        }
        // US-031 AC-1, AC-2: an entry outside the chapters, or nested, is
        // placed inline; its fact says so.
        const layoutInfo = env.entryLayout?.entries.get(block);
        const inlineMark =
          layoutInfo?.inline === true
            ? `#o2t-entry-mark((heading: ${typstString(layoutInfo.text)}, layout: ${typstString(layoutInfo.layout)}, size: "inline"))`
            : null;
        // US-038 AC-7: the detail row after the heading's figures; a heading
        // that is a term, an entry or a hidden part has none (the plan drops
        // those blocks).
        const detail = env.details?.rows.get(block);
        let row: string | null = null;
        if (detail !== undefined && env.details !== undefined) {
          const detailsEnv = env.details;
          const writer: DetailsWriter = {
            content: (value) =>
              emitInline(keepLinks(parseInline(value, detail.line)), ctx, {
                ...inlineOf(env),
                atBlockStart: true,
                breaks: 'space',
              }),
            icon: (path) => detailsEnv.icon(path, detail.line),
          };
          row = detailsCall(detail, detailsEnv.look, writer);
          if (row !== null) detailsEnv.written();
        }
        return {
          ...(sb === undefined ? {} : {sb}),
          // US-017 AC-8: images of a term follow its run-in paragraph.
          text: [
            // RPG Publisher US-021 AC-9 (#100): a run-in term's mark opens its
            // paragraph, so that it stands on the page where the term starts
            // however long the paragraph runs.
            role?.kind === 'term' &&
            role.runIn !== null &&
            chapterMark !== undefined
              ? `${chapterMark}\n${marked(env, block.line, line)}`
              : withMark(marked(env, block.line, line)),
            ...(inlineMark === null ? [] : [inlineMark]),
            ...(call === null ? [] : [call]),
            ...figures,
            ...(row === null ? [] : [row]),
          ].join('\n\n'),
          kind:
            role?.kind === 'term' && role.runIn !== null
              ? 'paragraph'
              : 'other',
        };
      }
      case 'list':
        // US-031 AC-12: a list at the top of a chapter entry's body.
        if (!nested && env.entryHeading !== null) {
          return {text: keptList(listItems(block, ctx, env)), kind: 'other'};
        }
        return {text: renderList(block, ctx, env), kind: 'list'};
      case 'blockquote': {
        // US-016 AC-1 to AC-6, AC-10: a callout is its own call, also with an
        // empty body; a plain quote is unchanged.
        const callout = findCallout(block);
        if (callout !== null) {
          const {header} = callout;
          const choice = env.callouts.use(header.type, header.typed);
          if (!choice.known) {
            ctx.warn(
              'CALLOUT_TYPE_UNKNOWN',
              `No style for callout type "${header.typed}"; the default box is used`,
              callout.line,
            );
          }
          const title =
            callout.title.length > 0
              ? emitInline(callout.title, ctx, {
                  ...inlineOf(env),
                  atBlockStart: true,
                })
              : choice.defaultTitle === ''
                ? null
                : escapeMarkup(choice.defaultTitle, {atBlockStart: true});
          // US-028 AC-6: the box's bottom inset and border are reserved.
          const inner = renderBlocks(
            callout.body,
            ctx,
            true,
            within(env, {pt: choice.reserve, em: 0}),
          );
          // US-016 AC-14b (#116): a title followed directly by a fit-flow
          // picture stays on that picture's page (`stickFirstFitProbe`).
          const body =
            title === null || env.noTitleStick === true
              ? inner
              : stickFirstFitProbe(inner);
          const text = emitCallout(
            choice.name,
            title,
            body === '' ? '' : indent(body, 2),
          );
          return {text: marked(env, block.line, text), kind: 'other'};
        }
        const body = renderBlocks(
          block.children,
          ctx,
          true,
          within(env, QUOTE_RESERVE),
        );
        const text =
          body === '' ? '' : `#quote(block: true)[\n${indent(body, 2)}\n]`;
        return {text: marked(env, block.line, text), kind: 'other'};
      }
      case 'code':
        // US-043 AC-1, AC-5: an encounter marker draws its rows (or nothing: dropped).
        if (block.lang === ENCOUNTER_BLOCK_LANG) {
          const call = env.encounters?.get(block) ?? '';
          return {
            text: call === '' ? '' : marked(env, block.line, call),
            kind: 'other',
          };
        }
        return {
          text: marked(env, block.line, rawBlock(block.value, block.lang)),
          kind: 'other',
        };
      case 'thematic-break':
        return {
          text: marked(env, block.line, '#line(length: 100%)'),
          kind: 'other',
        };
      case 'comment':
        ctx.commentDropped(block.line);
        return {text: '', kind: 'other'};
      case 'html-block':
        return {
          text: emitInline(
            htmlNodes(block.value, block.line),
            ctx,
            inlineOf(env),
          ),
          kind: 'paragraph',
        };
      case 'table': {
        const line = env.spreadTables?.get(block);
        let spread: string | undefined;
        const text = emitTable(
          block,
          ctx,
          (cell) =>
            emitInline(cell.children, ctx, {...inlineOf(env), breaks: 'call'}),
          env.mark,
          line === undefined || env.spreadWidth === undefined
            ? undefined
            : {
                width: env.spreadWidth,
                line,
                collect: inSection(position)
                  ? (data) => {
                      spread = data;
                    }
                  : undefined,
              },
        );
        return {text, kind: 'other', spread};
      }
      case 'footnote-def':
        // US-005 AC-4: a definition is written where it is referenced.
        return {text: '', kind: 'other'};
      case 'item':
        unsupported(ctx, 'item', block.line);
        return {
          text: renderBlocks(block.children, ctx, true, env),
          kind: 'other',
        };
      case 'row':
        unsupported(ctx, 'row', block.line);
        return {text: rowText(block, ctx, env), kind: 'paragraph'};
      case 'cell':
        unsupported(ctx, 'cell', block.line);
        return {
          text: emitInline(block.children, ctx, inlineOf(env)),
          kind: 'paragraph',
        };
      default: {
        // US-015 AC-12: a kind added to the tree later is never lost silently.
        const node = block as unknown as {
          kind: string;
          line: number;
          children?: unknown;
          value?: unknown;
        };
        unsupported(ctx, node.kind, node.line);
        const text = Array.isArray(node.children)
          ? emitInline(node.children as InlineNode[], ctx, inlineOf(env))
          : typeof node.value === 'string'
            ? escapeMarkup(node.value, {atBlockStart: true})
            : '';
        return {text, kind: 'paragraph'};
      }
    }
  });
  // US-018: the text of each block before the lines in front of it are added.
  const core =
    ranges.length === 0 && !collectFootnoteBlocks
      ? []
      : pieces.map((piece) => piece.text);
  // US-033 AC-1 to AC-3, AC-7: the openers of the entries chapters.
  if (!nested && outer.where === 'body' && outer.entryHeading === null) {
    const openers = openerLines(
      blocks,
      outer.entryLayout,
      runs.covered,
      (chapter) =>
        quickReferenceText(
          chapter,
          outer.entryLayout,
          outer.headings,
          (value) =>
            emitInline(flattenLinks(parseInline(value, 0)), ctx, {
              ...inlineOf(outer),
              atBlockStart: true,
              breaks: 'space',
            }),
        ),
    );
    pieces.forEach((piece, i) => {
      const lines = openers.before.get(i);
      if (lines === undefined) return;
      pieces[i] = {
        ...piece,
        text: piece.text === '' ? lines : `${lines}\n${piece.text}`,
      };
    });
    if (openers.end !== null) pieces.push({text: openers.end, kind: 'other'});
  }
  if (top !== null) {
    pieces.forEach((piece, i) => {
      const lines = top.before[i];
      if (lines === undefined) return;
      pieces[i] = {
        ...piece,
        text: piece.text === '' ? lines : `${lines}\n${piece.text}`,
      };
    });
    if (top.end !== null) pieces.push({text: top.end, kind: 'other'});
  }
  if (ranges.length > 0) {
    // RPG Publisher US-018 AC-1, AC-6, D1, D2, D5: the column stretches.
    const apart = new Set<number>(
      blocks.flatMap((block, i) =>
        runs.at.has(i) ||
        runs.covered.has(i) ||
        (keepAt.has(i) && !inColumn.has(i)) ||
        (block.kind === 'heading' && outer.statblocks?.models.has(block))
          ? [i]
          : [],
      ),
    );
    placeColumns(pieces, core, blocks, ranges, apart, splits, nested, ctx);
  }
  if (collectFootnoteBlocks) {
    blocks.forEach((block, i) => {
      const piece = pieces[i];
      const text = core[i];
      if (
        !piece ||
        !text ||
        !piece.text.endsWith(text) ||
        inSection(i) ||
        keepAt.has(i) ||
        keepCovered.has(i) ||
        runs.at.has(i) ||
        runs.covered.has(i) ||
        beside.has(i)
      )
        return;
      const prefix = piece.text.length - text.length;
      const start = piece.text.slice(0, prefix).split('\n').length;
      if (block.kind === 'heading') {
        // AC-9 (#100): a heading's marginalia mark follows it on a line of
        // its own; the heading line itself is what pairs with the paragraph.
        const own = text.replace(TRAILING_MARGINALIA, '');
        piece.repairTrail = own === text ? 0 : 1;
        piece.repairHeading =
          !own.includes('\n') &&
          /^(?:=+ |#heading\()/.test(own.slice(outer.mark(block.line).length));
        if (piece.repairHeading) {
          piece.strandedHeading = outer.headings.byNode.get(block);
        }
        return;
      }
      if (!hasFootnotes(text)) return;
      const rows = text.split('\n');
      if (block.kind === 'list') {
        const markers = new Set(
          block.children.map((item) => outer.mark(item.line)),
        );
        const starts = rows.flatMap((line, at) =>
          [...markers].some((mark) => mark !== '' && line.startsWith(mark))
            ? [at]
            : [],
        );
        piece.footnoteBlocks = starts.flatMap((at, index) => {
          const end = starts[index + 1] ?? rows.length;
          return hasFootnotes(rows.slice(at, end).join('\n'))
            ? [{first: start + at, last: start + end - 1}]
            : [];
        });
      } else if (
        block.kind === 'paragraph' ||
        (block.kind === 'blockquote' && findCallout(block) === null)
      ) {
        piece.footnoteBlocks = [{first: start, last: start + rows.length - 1}];
      }
    });
  }
  if (lead !== undefined && blocks[0]?.kind !== 'paragraph') {
    // The first block is not a paragraph (or there is none): marker alone.
    pieces.unshift({text: lead, kind: 'paragraph'});
  }
  return pieces;
}

/**
 * RPG Publisher US-019 AC-11 (#69): one cut of a paragraph that holds a
 * placed picture: the text before or after it, or the picture's call.
 */
type Segment = {text: string} | {place: string};

/**
 * RPG Publisher US-019 | AC-11 (#69): cuts the text of a paragraph at the
 * `calls` of its placed pictures (taken from the emitter, in order, so what
 * the picture's line says does not matter). The text between them keeps its
 * own paragraphs, as an image's blank lines make them (US-003 AC-1c): no
 * paragraph is split, only the stretch is interrupted. Null without a call,
 * or when one is not found in the text (then nothing is cut and the
 * paragraph stays as it was written).
 */
function splitAtPlaced(
  text: string,
  calls: readonly string[],
): Segment[] | null {
  if (calls.length === 0) return null;
  const out: Segment[] = [];
  let from = 0;
  for (const call of calls) {
    const at = text.indexOf(call, from);
    if (at < 0) return null;
    const before = text.slice(from, at).trim();
    if (before !== '') out.push({text: before});
    out.push({place: call});
    from = at + call.length;
  }
  const rest = text.slice(from).trim();
  if (rest !== '') out.push({text: rest});
  return out;
}

/**
 * RPG Publisher US-019 | AC-11 (#69): puts the line mark of a paragraph in
 * front of its first cut, as `marked` does for the whole paragraph.
 */
function markFirstText(segments: Segment[], mark: string): Segment[] {
  const [first, ...rest] = segments;
  if (mark === '' || first === undefined) return segments;
  return [
    'place' in first ? {place: mark + first.place} : {text: mark + first.text},
    ...rest,
  ];
}

/**
 * RPG Publisher US-018 | AC-1, AC-6, D1, D2, D5 | US-019 | AC-11 (#69):
 * writes each column section of `ranges` as stretches, in place: the blocks
 * of a section are gathered into one `o2t-columns` call, which stands at the
 * section's first block (the others become empty). The section is
 * interrupted — the stretch closes and the next one opens after it — by a
 * block that has lines in front of it (the page breaks of a heading rule, a
 * note's `o2t-break`, the book's own lines: they stay outside, Typst refuses
 * them inside a column block) and by a piece of `apart` (an entry, a keep
 * region that leaves its section), which is written as it was. `core` holds
 * each block's text without the lines in front of it. A table among the
 * gathered blocks may span both columns (D1; decided by Typst). Assumes the
 * lines in front are the whole difference between a piece's text and its
 * core.
 *
 * AC-11, D8: a paragraph in `splits` holds a placed picture. The text of the
 * paragraph stays in the stretches, in order; at each picture the stretch
 * closes, the `#o2t-place(…)` call is written outside the columns (as the
 * probes `cols-split` and `cols-split-long` measured: not inside, not in the
 * parent scope), and the next stretch opens right after it. A picture
 * before any text of the section, or after the last, leaves no empty
 * stretch. Several stretches and calls of one block are written one after
 * the other at the block's place.
 */
function placeColumns(
  pieces: Piece[],
  core: readonly string[],
  blocks: readonly BlockNode[],
  ranges: readonly ColumnRange[],
  apart: ReadonlySet<number>,
  splits: ReadonlyMap<number, readonly Segment[]>,
  nested: boolean,
  ctx: EmitContext,
): void {
  for (const range of ranges) {
    let open: {prefix: string; parts: StretchPart[]; at: number[]} | null =
      null;
    // What each block of the range now writes, in order (several only for
    // the blocks of `splits`).
    const written = new Map<number, string[]>();
    const blanked: number[] = [];
    const write = (at: number, text: string): void => {
      written.set(at, [...(written.get(at) ?? []), text]);
    };
    const close = (): void => {
      if (open === null) return;
      const id = ctx.markColumnsPlaced();
      const text = stretchText(
        open.parts,
        range.line,
        (parts) => join(parts, nested),
        id,
      );
      const [first, ...rest] = open.at as [number, ...number[]];
      write(first, open.prefix === '' ? text : `${open.prefix}\n${text}`);
      blanked.push(...rest);
      open = null;
    };
    for (let k = range.from; k < range.to; k++) {
      const piece = pieces[k] as Piece;
      const body = core[k] as string;
      if (piece.text === '') continue;
      const prefix =
        piece.text === body
          ? ''
          : body === ''
            ? piece.text
            : piece.text.slice(0, piece.text.length - body.length - 1);
      if (prefix !== '' || body === '' || apart.has(k)) close();
      if (body === '' || apart.has(k)) continue;
      const cuts = splits.get(k);
      if (cuts !== undefined) {
        // The lines in front stay outside, in front of the first stretch
        // or, when a picture comes first, of the picture.
        let lines = prefix;
        for (const cut of cuts) {
          if ('place' in cut) {
            close();
            write(k, lines === '' ? cut.place : `${lines}\n${cut.place}`);
            lines = '';
            continue;
          }
          if (open === null) {
            open = {prefix: lines, parts: [], at: []};
            lines = '';
          }
          open.parts.push({text: cut.text, kind: 'paragraph', table: false});
          if (!open.at.includes(k)) open.at.push(k);
        }
        continue;
      }
      open ??= {prefix, parts: [], at: []};
      open.parts.push({
        text: body,
        kind: piece.kind,
        table: blocks[k]?.kind === 'table',
        spread: piece.spread,
      });
      open.at.push(k);
    }
    close();
    for (const k of blanked) pieces[k] = {text: '', kind: 'other'};
    for (const [at, texts] of written) {
      pieces[at] = {text: texts.join('\n\n'), kind: 'other'};
    }
  }
}

/** US-025, US-026, US-027: the lines in front of each top-level block and after the last. */
interface TopLines {
  before: (string | undefined)[];
  end: string | null;
  /** US-053 AC-8: lines of headings in a keep region whose break was dropped. */
  dropped: number[];
}

/**
 * US-025 | AC-2 to AC-5, US-026 | AC-3 to AC-6: The lines in front of the
 * top-level blocks of the body: the book's lines (`book.before`) first, then
 * the break lines of the headings that break, and the book's lines after the
 * last block. A heading breaks when it is not empty and is neither a glossary
 * term nor a heading inside a term (`env.glossary.roles`; the heading of a
 * glossary section itself breaks by its level), nor hidden, nor in
 * `book.noBreak` (the book's own lines set its page, so the two never meet).
 * Headings that follow each other with no block between them form a run that
 * gets one break, before its first heading, with the strongest of their rules
 * (AC-4). The first block of the body is no exception (decision 1). Called
 * only for the top level of the body: a break in a container cannot compile.
 */
function topLines(
  blocks: readonly BlockNode[],
  env: BlockEnv,
  inKeep: ReadonlySet<BlockNode> = new Set(),
): TopLines {
  const before: (string | undefined)[] = blocks.map(() => undefined);
  const dropped: number[] = [];
  const {breaks, book} = env;
  if (breaks !== undefined) {
    const breakDepth = (block: BlockNode | undefined): number | null =>
      block?.kind === 'heading' &&
      !env.glossary.roles.has(block) &&
      !env.hidden.has(block) &&
      // US-031 AC-11, AC-16: the entry layout writes the breaks in a chapter.
      env.entryLayout?.bodies.has(block) !== true &&
      // US-033 AC-2: the entries chapter writes its own openers.
      env.entryLayout?.chapters.has(block) !== true &&
      env.entryLayout?.sections.has(block) !== true &&
      book?.noBreak.has(block) !== true &&
      env.headings.byNode.has(block)
        ? block.depth
        : null;
    // US-053 AC-8: a heading inside a keep region never breaks; when it
    // would (a level rule or a note rule), the break is reported dropped.
    const breaking = (block: BlockNode | undefined): number | null => {
      const depth = breakDepth(block);
      if (depth === null || block === undefined || !inKeep.has(block)) {
        return depth;
      }
      const rules = [
        ...(breaks.noteRules?.get(block) ?? []),
        ruleOf(breaks.rules, depth),
      ];
      if (breakLines(mergeRules(rules), breaks.facingPages) !== null) {
        dropped.push(block.line);
      }
      return null;
    };
    let i = 0;
    while (i < blocks.length) {
      const first = breaking(blocks[i]);
      if (first === null) {
        i++;
        continue;
      }
      // US-051 AC-2, AC-3: the note rules of a heading come before its level
      // rule, so of two sides the note rule wins (mergeRules keeps the first
      // of equal strength).
      const run: BreakRule[] = [];
      const add = (block: BlockNode | undefined, depth: number) => {
        for (const rule of (block && breaks.noteRules?.get(block)) ?? []) {
          run.push(rule);
        }
        run.push(ruleOf(breaks.rules, depth));
      };
      add(blocks[i], first);
      let j = i + 1;
      for (let depth = breaking(blocks[j]); depth !== null;) {
        add(blocks[j], depth);
        j++;
        depth = breaking(blocks[j]);
      }
      const lines = breakLines(mergeRules(run), breaks.facingPages);
      if (lines !== null) before[i] = lines;
      i = j;
    }
  }
  if (book !== undefined) {
    blocks.forEach((block, i) => {
      const lines = book.before.get(block);
      if (lines === undefined) return;
      const known = before[i];
      before[i] = known === undefined ? lines : `${lines}\n${known}`;
    });
  }
  return {before, end: book?.end ?? null, dropped};
}

/** A line that breaks the page (`breaks.ts` is its only writer). */
const PAGE_BREAK_LINE = /^#pagebreak\(/m;

/**
 * US-028 | AC-3, AC-4 (decisions 5, 10): true when nothing after `position`
 * can fill the page below an image: the next top-level block (comments and
 * footnote definitions write nothing and are skipped) starts with a written
 * page break — a US-025 heading break, the first chapter after the front
 * matter, the back notes' start, contents in the body — or no top-level
 * block follows (the note's end, also before the end padding or contents at
 * the end). The one decider of "a page break follows" (SCAR-017): it reads
 * the lines `topLines` puts in front of the blocks.
 */
function pageBreakAfter(
  blocks: readonly BlockNode[],
  position: number,
  top: TopLines,
): boolean {
  for (let j = position + 1; j < blocks.length; j++) {
    const kind = blocks[j]?.kind;
    if (kind === 'comment' || kind === 'footnote-def') continue;
    return PAGE_BREAK_LINE.test(top.before[j] ?? '');
  }
  return true;
}

/** Options of {@link emitBlocks}. */
export interface BlockOptions {
  spreadTables?: ReadonlyMap<BlockNode, number>;
  spreadWidth?: number;
  /**
   * Labels and levels of all headings of the document (US-002). Default: the
   * index of `blocks`. The pipeline passes one index for the whole document,
   * so that nested calls and the link resolver (US-004) use the same labels.
   */
  headings?: HeadingIndex;
  /** US-004 AC-1c: spell out external addresses in footnotes (default true). */
  externalLinkFootnotes?: boolean;
  /** US-005 AC-6: answers whether the body font has the task-list glyphs. */
  fonts?: FontInfo;
  /** US-005 AC-6: the effective body font family (default: Typst's own). */
  bodyFamily?: string;
  /**
   * US-003 AC-8: finds and checks image files. Without it images keep their
   * alt text and report `NODE_UNSUPPORTED`. A `headings` index passed with it
   * must be made with `indexHeadings(blocks, {dropImages: true})`.
   */
  assets?: AssetResolver;
  /**
   * US-016 AC-8, AC-10: resolves callout types and records the used styles.
   * Default: a recorder over the built-in styles only.
   */
  callouts?: CalloutRecorder;
  /** US-004 AC-11: called once for each internal link written. */
  recordLink?: () => void;
  /**
   * US-018 AC-2, AC-3: write `#page-ref(<label>)` after the selected internal
   * links (`level`; `record` is called for each call). Default: none.
   */
  pageRefs?: Omit<PageRefEnv, 'inExplanation'>;
  /**
   * US-017: the glossary plan of `blocks` (`findGlossary` over the same
   * `headings`). Default: no rule applies.
   */
  glossary?: GlossaryPlan;
  /**
   * US-025 AC-2: the break rules of the top-level headings and the facing
   * pages. Default: no breaks.
   */
  breaks?: BreakOptions;
  /**
   * US-026 AC-2: top-level headings written as `#metadata(none) <label>`
   * only (a hidden colophon or back-notes heading). Default: none.
   */
  hidden?: ReadonlySet<BlockNode>;
  /**
   * US-022 AC-4: top-level headings written without a number (a glossary
   * section, a printed colophon or back-notes heading); set only while the
   * numbering is on. Default: none.
   */
  unnumbered?: ReadonlySet<BlockNode>;
  /**
   * US-022 AC-4 (#92): top-level headings inside a colophon or back-notes
   * section, written without a number and outside the contents. Default: none.
   */
  matterSub?: ReadonlySet<BlockNode>;
  /** US-026 AC-3 to AC-6: the book's page lines. Default: none. */
  book?: BookLines;
  /**
   * US-027 AC-3 (decision 4): write headings inside a callout, quote or list
   * item unlisted and bookmarked (set while the contents are on). Default:
   * false (they are written as every other heading).
   */
  unlistNested?: boolean;
  /**
   * US-026 AC-8: labels of headings that are not written at all (an empty
   * part left out); links to them are unresolved. Default: none.
   */
  gone?: ReadonlySet<string>;
  /**
   * US-028 AC-2, AC-3: write the images of the body's paragraphs with the
   * `fit-flow` call (`min` = `images.minScale` / 100, `sides` = facing
   * pages); the images of the `noFloat` top-level blocks (the back notes)
   * never float. Default: none (today's output).
   */
  fit?: {
    min: number;
    sides: boolean;
    noFloat: ReadonlySet<BlockNode>;
    plain?: ReadonlySet<BlockNode>;
  };
  /**
   * RPG Publisher US-019 AC-1: how `page` and `bleed` images are placed at
   * the top level of the body; never in the `never` blocks. Default: none
   * (no picture is placed; a piece warns `IMAGE_PLACE_IGNORED`).
   */
  place?: BlockPlace;
  /**
   * US-030 AC-10, AC-16: the statblocks of the entry headings; an entry
   * heading is followed by its statblock call. Default: none.
   */
  statblocks?: StatblockEnv;
  /** US-038 AC-7: the detail rows of the headings. Default: none. */
  details?: DetailsEnv;
  /** US-043 AC-1, AC-5: the call drawn at each encounter marker. Default: none. */
  encounters?: ReadonlyMap<BlockNode, string>;
  /** US-031: the entry layout of the entries chapters. Default: none. */
  entryLayout?: EntryLayoutEnv;
  /**
   * US-015 AC-8: text put at the start of every heading, paragraph, item, quote,
   * code block, rule, table and table row (not inside a footnote definition),
   * given the source line. The pipeline uses it to build the line map and
   * removes it again. Default: none.
   */
  mark?: (line: number) => string;
  /** Eligible top-level footnote blocks, populated without changing the markup. */
  footnoteBlocks?: BodyRange[];
  /**
   * US-052 AC-1 to AC-3 (#226): the keep regions of the top-level blocks;
   * each region's blocks are wrapped in one unbreakable block. Default: none.
   */
  keeps?: readonly KeepRegion[];
  /** US-052 AC-5 (#227): facing pages on (default false). */
  facingPages?: boolean;
  /**
   * RPG Publisher US-018 AC-1 (#60): the headings that open a column section
   * → the line of their marker or block (`planColumns`). Default: none.
   */
  columns?: ReadonlyMap<BlockNode, number>;
  /**
   * RPG Publisher US-021 AC-2 (#76): the line of a top-level H1 → the mark
   * written after it (`marginaliaMark`). Default: none.
   */
  chapterMarks?: ReadonlyMap<number, string>;
  /** RPG Publisher US-021 AC-5 (#79): the drop caps. Default: none. */
  dropCaps?: DropCaps;
}

const NO_COLUMNS: ReadonlyMap<BlockNode, number> = new Map();

/**
 * US-001 (block part of AC-1 to AC-16) | US-015 AC-12: Typst for the blocks of
 * a document.
 *
 * Reports dropped or unsupported markup into `ctx` and keeps the text of every
 * node. Assumes `blocks` come from `parse` (US-014); the frontmatter is not part
 * of them (AC-10). The result has no blank line at its start or end. Never
 * changes `blocks`; the same input gives the same output.
 */
export function emitBlocks(
  blocks: readonly BlockNode[],
  ctx: EmitContext,
  options: BlockOptions = {},
): string {
  const headings =
    options.headings ??
    indexHeadings(blocks, {dropImages: options.assets !== undefined});
  const links = {
    headings,
    externalLinkFootnotes: options.externalLinkFootnotes ?? true,
    gone: options.gone,
    record: options.recordLink,
  };
  const tasks = new TaskMarkers(ctx, options.fonts, options.bodyFamily);
  const mark = options.mark ?? NO_MARK;
  const callouts = options.callouts ?? createCalloutRecorder();
  const glossary = options.glossary ?? EMPTY_GLOSSARY_PLAN;
  const base = {
    spreadTables: options.spreadTables,
    spreadWidth: options.spreadWidth,
    headings,
    links,
    tasks,
    assets: options.assets,
    mark,
    callouts,
    glossary,
    pageRefs: options.pageRefs,
    breaks: options.breaks,
    hidden: options.hidden ?? new Set<BlockNode>(),
    unnumbered: options.unnumbered ?? new Set<BlockNode>(),
    matterSub: options.matterSub ?? new Set<BlockNode>(),
    book: options.book,
    unlistNested: options.unlistNested ?? false,
    place: undefined,
    statblocks: options.statblocks,
    details: options.details,
    encounters: options.encounters,
    entryLayout: options.entryLayout,
    entryHeading: null,
    keeps: options.keeps ?? [],
    facingPages: options.facingPages ?? false,
    columns: options.columns ?? NO_COLUMNS,
    chapterMarks: options.chapterMarks ?? new Map<number, string>(),
    dropCaps:
      options.dropCaps === undefined
        ? undefined
        : {
            ...options.dropCaps,
            openings: dropCapOpenings(
              blocks,
              options.dropCaps,
              (heading) =>
                headings.byNode.has(heading) &&
                !glossary.roles.has(heading) &&
                options.hidden?.has(heading) !== true &&
                options.details?.rows.has(heading) !== true,
            ),
          },
    inColumn: false,
  };
  const fit: BlockFit | undefined =
    options.fit === undefined ? undefined : {...options.fit, reserve: null};
  // US-018 AC-2: a footnote called from an explanation is part of it; the
  // definitions are not top-level blocks of a term, so nothing else sets it.
  const notes: Notes = new Notes(blocks, ctx, (def, inExplanation, noteCtx) =>
    renderBlocks(def.children, noteCtx, false, {
      ...base,
      notes,
      where: 'footnote',
      mark: NO_MARK,
      inExplanation,
      // US-028 AC-2: an image in a footnote is written as today.
      fit: undefined,
    }),
  );
  const text = renderBlocks(
    blocks,
    ctx,
    false,
    {
      ...base,
      notes,
      where: 'body',
      inExplanation: false,
      fit,
      place: options.place,
    },
    undefined,
    false,
    options.footnoteBlocks,
  );
  notes.finish();
  return text;
}
