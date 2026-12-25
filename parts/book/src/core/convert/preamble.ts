// US-015 AC-2: the rules of the preamble, in a registry with fixed order
// numbers. Pure: no Obsidian, Node, or I/O imports.
//
// Later stories register their rules here with the order numbers reserved in
// the story (text-and-fonts 40, cover 90), so no other rule moves.
import {
  KEEP_BREAK_BEFORE_LINE,
  KEEP_DROPPED_LINE,
  KEEP_OVER_DEF,
} from '../compile/settle';
import {
  FIRST_ROUND_LINKS,
  FIT_FLOW_HELPER,
  FIT_HINT_LINES,
  FIT_IMAGE_HELPER,
  MARGIN_HELPER,
  placeHelper,
  SIZED_IMAGE_HELPER,
  FOOTNOTE_PAGE_RULE,
  FOOTNOTE_RESTART_RULE,
  DROP_CAP_HELPER,
  headingDecorationRule,
  headingNumberingRule,
} from '../emit';
import {SPREAD_TABLE_HELPER} from '../emit/table';
import {emitPageSetup} from '../layout/page-setup';
import type {ConvertSettings} from './types';

export const DEFAULT_HIGHLIGHT_COLOR = '#ffeb3b';
export const DEFAULT_HEADING_NUMBERING = '1.1';

// Built in two parts: the import-purity test of AC-9 reads every module name
// out of the source text and must not take this Typst line for one.
const TEMPLATE_IMPORT = ['#import', '"template.typ": *'].join(' ');

/** US-023 AC-1: applies the template's `template(doc)` to the document. */
const TEMPLATE_HOOK = '#show: template';

/** What a rule may look at. */
export interface PreambleContext {
  noteName: string;
  settings: ConvertSettings;
  /** True when a found image is placed with the `fit-image` helper. */
  usesFitImage: boolean;
  /** US-016 AC-1: a block image is drawn with explicitly requested dimensions. */
  usesSizedImage?: boolean;
  /** US-028 AC-3: true when an image is written with the `fit-flow` call. */
  usesFitFlow?: boolean;
  /** RPG Publisher US-019 AC-14: true when a picture is placed. */
  usesPlace?: boolean;
  /** The cover pages (US-011), or null when there is no cover. */
  cover?: string | null;
  /** US-010 AC-2: the four font lines, or null without font settings. */
  fonts?: string | null;
  /** US-016 AC-11: the callout styles and helper, or null without callouts. */
  callouts?: string | null;
  /** US-017 AC-6: the term helper, or null without a term. */
  glossary?: string | null;
  /** US-019 AC-3: the page-furniture rule, or null when it is off. */
  furniture?: string | null;
  /** US-004 AC-11: true when the body holds an internal link. */
  usesInternalLinks?: boolean;
  /** US-018 AC-3: the page-ref helper, or null without a call in the body. */
  pageRefs?: string | null;
  /** US-030 AC-15: the statblock helper; null when no entry draws one. */
  statblock?: string | null;
  /** US-031: the entry layout; null when no chapter places an entry. */
  entries?: string | null;
  /** US-038: the detail row helpers; null when no row is drawn. */
  details?: string | null;
  /** US-043: the encounter row helpers; null when no block is drawn. */
  encounter?: string | null;
  /** US-052 AC-5 (#227): true when the note has keep regions. */
  keeps?: boolean;
  /** RPG Publisher US-018 AC-1, AC-4: the gap and the stretch helper; null without a column stretch. */
  columns?: string | null;
  /** RPG Publisher US-021 AC-5: true when an opening has a drop cap. */
  usesDropCap?: boolean;
  /** RPG Publisher US-022 AC-11 (#94): true when the body holds a footnote call. */
  usesFootnotes?: boolean;
  /** US-020: true when the body holds a spread table (its helper reads the margins). */
  spreadTables?: boolean;
  /** RPG Publisher US-023 AC-9: true when a header or footer row has a picture or marginalia (its picture room reads the margin). */
  furnitureMargin?: boolean;
}

/**
 * Book US-009 | AC-15 (#118): true when a reader of the page margins is
 * written, so that the shared `o2t-margin` helper is too, and only then (a book
 * without a reader keeps its text). One predicate for every reader: a picture
 * on a page of its own, the image fit, columns, keep-together, the footnote
 * repair, the spread table check and the picture room of the header and footer
 * rows. A new reader of the page margins adds its condition here; the
 * structure test of #118 fails when one is missing.
 */
export function needsMargin(context: PreambleContext): boolean {
  return (
    context.usesPlace === true ||
    context.usesFitFlow === true ||
    (context.columns !== undefined && context.columns !== null) ||
    context.keeps === true ||
    context.usesFootnotes === true ||
    context.spreadTables === true ||
    context.furnitureMargin === true
  );
}

/** One rule of the preamble; `render` returns null when it writes nothing. */
export interface PreambleRule {
  id: string;
  /** Position in the preamble; unique. */
  order: number;
  render(context: PreambleContext): string | null;
}

export const PREAMBLE_RULES: readonly PreambleRule[] = [
  {
    // US-023 AC-1, AC-3: the hook right after the import, before every rule
    // the plugin generates, so those win on a conflict (measured 2026-10-22).
    id: 'template-import',
    order: 20,
    render: ({settings}) => {
      if (settings.template !== true) return null;
      return settings.templateHook === true
        ? `${TEMPLATE_IMPORT}\n${TEMPLATE_HOOK}`
        : TEMPLATE_IMPORT;
    },
  },
  {
    id: 'page',
    order: 30,
    render: ({settings}) => emitPageSetup(settings.page),
  },
  {
    // Book US-009 AC-15 (#118): right after the page rule, before every
    // reader of the margins and after the template import, so that the
    // plugin's definition wins over a template's.
    id: 'margin',
    order: 31,
    render: (context) => (needsMargin(context) ? MARGIN_HELPER : null),
  },
  {
    // US-020: the spread table helper reads the margins through `o2t-margin`,
    // so it stands after it (it was written before the registry, #118).
    id: 'spread-tables',
    order: 31.5,
    render: ({spreadTables}) =>
      spreadTables === true ? SPREAD_TABLE_HELPER : null,
  },
  {
    // US-010 AC-2: after the page rules, before the highlight rule.
    id: 'text-and-fonts',
    order: 40,
    render: ({fonts}) => fonts ?? null,
  },
  {
    // RPG Publisher US-019 AC-5, AC-14: once, only when a picture has its own
    // page; before the furniture, whose header and footer ask it.
    id: 'place',
    order: 43,
    render: ({usesPlace, settings}) =>
      usesPlace === true ? placeHelper(settings.page.slug) : null,
  },
  {
    // US-019 AC-3: after the fonts (the header uses the body font), before
    // the highlight rule; only when folios or the header are on.
    id: 'page-furniture',
    order: 45,
    render: ({furniture}) => furniture ?? null,
  },
  {
    // US-004 AC-11 (#126): before the page-refs helper, which asks it.
    id: 'first-round-links',
    order: 46,
    render: ({usesInternalLinks}) =>
      usesInternalLinks === true ? FIRST_ROUND_LINKS : null,
  },
  {
    // US-018 AC-3: after the furniture (the folios it prints), before the
    // highlight rule; only when the body holds a page-ref call.
    id: 'page-refs',
    order: 47,
    render: ({pageRefs}) => pageRefs ?? null,
  },
  {
    id: 'highlight',
    order: 50,
    render: ({settings}) =>
      `#set highlight(fill: rgb("${settings.highlightColor ?? DEFAULT_HIGHLIGHT_COLOR}"))`,
  },
  {
    id: 'heading-numbering',
    order: 60,
    render: ({settings}) =>
      headingNumberingRule(
        settings.headingNumbering ?? DEFAULT_HEADING_NUMBERING,
      ),
  },
  {
    // RPG Publisher US-021 AC-1: after the numbering it prints; before the
    // footnote restart, which hands the heading on to this rule.
    id: 'heading-decoration',
    order: 65,
    render: ({settings}) => headingDecorationRule(settings.decoration),
  },
  {
    // RPG Publisher US-021 AC-5: only when an opening has a drop cap.
    id: 'drop-cap',
    order: 66,
    render: ({usesDropCap}) => (usesDropCap === true ? DROP_CAP_HELPER : null),
  },
  {
    // US-022 AC-11 (#94): footnotes restart on every page; a document
    // without footnotes keeps the old line and so converts as before.
    id: 'footnote-restart',
    order: 70,
    render: ({usesFootnotes}) =>
      usesFootnotes === true ? FOOTNOTE_PAGE_RULE : FOOTNOTE_RESTART_RULE,
  },
  {
    id: 'fit-image',
    order: 80,
    render: ({usesFitImage}) => (usesFitImage ? FIT_IMAGE_HELPER : null),
  },
  {
    id: 'sized-image',
    order: 80.5,
    render: ({usesSizedImage}) => (usesSizedImage ? SIZED_IMAGE_HELPER : null),
  },
  {
    // US-028 AC-3: after the image helper, once, only when an image uses it;
    // AC-17: its hints lines right before it.
    id: 'fit-flow',
    order: 81,
    render: ({usesFitFlow}) =>
      usesFitFlow === true ? `${FIT_HINT_LINES}\n${FIT_FLOW_HELPER}` : null,
  },
  {
    // US-052 AC-5 (#227): the keep-dropped line, only when the note has
    // keep regions; `withKeepDropped` rewrites it for the re-compile.
    id: 'keep-dropped',
    order: 82,
    render: ({keeps}) =>
      keeps === true
        ? `${KEEP_DROPPED_LINE}\n${KEEP_BREAK_BEFORE_LINE}\n${KEEP_OVER_DEF}`
        : null,
  },
  {
    // RPG Publisher US-018 AC-1, AC-4, AC-9: the gap and the stretch helper,
    // only when the body has a column stretch (a book without the switch is
    // as before).
    id: 'columns',
    order: 82.5,
    render: ({columns}) => columns ?? null,
  },
  {
    // US-016 AC-11: after the image helper, before the cover; only when the
    // body holds a callout.
    id: 'callouts',
    order: 85,
    render: ({callouts}) => callouts ?? null,
  },
  {
    // US-017 AC-6: after the callouts, before the cover; only when the body
    // holds a glossary term.
    id: 'glossary',
    order: 86,
    render: ({glossary}) => glossary ?? null,
  },
  {
    // US-030 AC-15: after the glossary helper, before the cover; only when
    // the body holds a statblock.
    id: 'statblock',
    order: 87,
    render: ({statblock}) => statblock ?? null,
  },
  {
    // US-031: after the statblock helper (its entries draw statblocks),
    // before the cover; only when a chapter places an entry.
    id: 'entries',
    order: 88,
    render: ({entries}) => entries ?? null,
  },
  {
    // US-038: after the entry layout, before the cover; only when a detail
    // row is drawn.
    id: 'details',
    order: 89,
    render: ({details}) => details ?? null,
  },
  {
    // US-043: after the detail rows, before the cover; only when a block is drawn.
    id: 'encounter',
    order: 89.5,
    render: ({encounter}) => encounter ?? null,
  },
  {
    // US-011 AC-4: after everything that sets up the document, with a blank
    // line before it so that the pages read as their own block.
    id: 'cover',
    order: 90,
    render: ({cover}) =>
      cover === undefined || cover === null ? null : `\n${cover}`,
  },
];

/** The problems of a registry: an id or an order number used twice. */
export function checkPreambleRules(rules: readonly PreambleRule[]): string[] {
  const problems: string[] = [];
  const ids = new Map<string, number>();
  const orders = new Map<number, string[]>();
  for (const rule of rules) {
    ids.set(rule.id, (ids.get(rule.id) ?? 0) + 1);
    orders.set(rule.order, [...(orders.get(rule.order) ?? []), rule.id]);
  }
  for (const [id, count] of ids) {
    if (count > 1) problems.push(`The id "${id}" is registered ${count} times`);
  }
  for (const [order, names] of orders) {
    if (names.length > 1) {
      problems.push(`The order number ${order} is used by ${names.join(', ')}`);
    }
  }
  return problems;
}

/** The lines of the rules, sorted by order number; null results are skipped. */
export function renderPreamble(
  rules: readonly PreambleRule[],
  context: PreambleContext,
): string[] {
  const problems = checkPreambleRules(rules);
  if (problems.length > 0) {
    throw new Error(`Invalid preamble rules: ${problems.join('; ')}`);
  }
  return [...rules]
    .sort((a, b) => a.order - b.order)
    .map((rule) => rule.render(context))
    .filter((text): text is string => text !== null);
}
