// US-015: the types of the conversion pipeline. Pure: no Obsidian, Node, or I/O
// imports.
import type {AssetUse} from '../assets';
import type {CoverSettings} from '../cover';
import type {FontInfo, ImageFact, Warning} from '../emit';
import type {FontsSettings} from '../fonts/types';
import type {DecorationSettings} from '../layout/decoration';
import type {
  BookSettings,
  BreakRule,
  BreakRules,
  ImagesSettings,
  PageFurniture,
  PageGeometry,
  TocSettings,
} from '../layout/page-setup';
import type {
  CalloutsSettings,
  ColorMode,
  DetailsSettings,
  EntriesSettings,
  HeadingRulesSettings,
} from '../markers';

/**
 * US-015 AC-13: the vault as the pipeline sees it. The plugin implements it
 * over the Obsidian vault; the core never reads a file itself.
 */
export interface AssetIndex {
  /** Every file of the vault by path (any type). */
  readonly files: readonly string[];
  /**
   * The first bytes of one file, `length` of them (default 16, the least that
   * is needed); may reject. A file shorter than `length` gives all it has.
   */
  readHead(path: string, length?: number): Promise<Uint8Array>;
  /**
   * RPG Publisher #115: the size of one file in bytes, without reading it;
   * undefined when it is not known (then the file is read to compare it).
   */
  sizeOf?(path: string): number | undefined;
}

/** US-015 AC-3: what the pipeline needs from the settings. */
export interface ConvertSettings {
  /** The resolved page geometry (US-009). Required. */
  page: PageGeometry;
  /** `#rrggbb`; default `#ffeb3b`. */
  highlightColor?: string;
  /** A Typst numbering pattern or `none`; default `1.1`. */
  headingNumbering?: string;
  /** Default true (US-004 AC-1c). */
  externalLinkFootnotes?: boolean;
  /**
   * US-018 AC-1, AC-6: page numbers after internal links; missing means off
   * (older callers and tests are unchanged). Level 1 to 6; the word as typed.
   */
  linkPageNumbers?: boolean;
  linkPageLevel?: number;
  linkPageWord?: string;
  /** True when a template file is copied next to the `.typ`; default false. */
  template?: boolean;
  /**
   * US-023 AC-1: true when that template defines `template` (the plugin reads
   * it with `definesTemplateHook`); ignored without `template`. Default false.
   */
  templateHook?: boolean;
  /** US-011: the cover settings; missing means no cover (mode `none`). */
  cover?: CoverSettings;
  /** RPG Publisher US-021: heading decoration and drop caps; missing means none. */
  decoration?: DecorationSettings;
  /** US-010: the font settings; missing means no font rule (older callers). */
  fonts?: FontsSettings;
  /** US-016 AC-7, AC-8: callout styles of the preset; missing means `{}`. */
  callouts?: CalloutsSettings;
  /**
   * US-017 AC-1: heading rules of the preset; missing means `{}`. The
   * built-in mapping is added by `convert`.
   */
  headingRules?: HeadingRulesSettings;
  /**
   * US-019 AC-1, AC-8: folios and running header; missing means both off
   * (older callers and tests are unchanged).
   */
  pageFurniture?: PageFurniture;
  /**
   * RPG Publisher US-023 AC-9: the lines of the items of the header and the
   * footer in the preset note (`page.header.right[1]`), for the warnings of a
   * picture; missing means line 0.
   */
  furnitureLines?: Readonly<Record<string, number>>;
  /**
   * US-025 AC-1: the break rule per heading level; missing (or a missing
   * level) means `none` (older callers and tests are unchanged).
   */
  breakBefore?: Partial<BreakRules>;
  /**
   * US-026: the book settings; missing (or a missing field) means the
   * built-in value of `DEFAULT_BOOK` (both part headings hidden).
   */
  book?: Partial<BookSettings>;
  /**
   * US-027: the table of contents; missing (or `depth` 0) means no contents
   * (today's output).
   */
  toc?: Partial<TocSettings>;
  /**
   * US-028 AC-1: the image fit; missing (or `minScale` 100) means no fit
   * (today's output).
   */
  images?: Partial<ImagesSettings>;
  /**
   * US-030 AC-8: the `entries` group (statblock fields, tag labels). Without
   * it entry blocks are still read and never printed, but no statblock is
   * written (AC-11, the built-in case).
   */
  entries?: EntriesSettings;
  /**
   * US-038 AC-5: the `details` group (the badges of the row). Without it, or
   * with no item, a details block is read and dropped: no row, no warning.
   */
  details?: DetailsSettings;
  /** US-030 AC-8, AC-15: `grayscale` draws the statblock in gray; default `color`. */
  colorMode?: ColorMode;
}

/** US-015 AC-1: the input of {@link convert}. */
export interface ConvertInput {
  /** The text of the note, frontmatter included. */
  source: string;
  /** The name of the note without extension. */
  noteName: string;
  /** Vault path of the note. */
  notePath: string;
  settings: ConvertSettings;
  assets: AssetIndex;
  /**
   * Answers whether a font has a glyph (US-005 AC-6); optional. A catalog
   * (US-010) also gives the names of the families (`resolve`).
   */
  fonts?: FontInfo & {resolve?: (name: string) => string | null};
  /**
   * US-051 AC-7: the exported note's own `typst-break` frontmatter key (the
   * plugin reads and validates it); applied to the note's first top-level
   * heading. Optional.
   */
  noteBreak?: BreakRule;
  /**
   * US-053 AC-11: the exported note's own `typst-keep: true` frontmatter key
   * (the plugin reads and validates it); keeps the note's first top-level
   * heading's section. Optional.
   */
  noteKeep?: boolean;
}

/** US-015 AC-8: one line of the `.typ` and the source line it comes from. */
export interface LineMapEntry {
  /** 1-based line of the `.typ`. */
  typLine: number;
  /** 1-based line of the source note, frontmatter counted. */
  sourceLine: number;
}

/** US-015 AC-1: the result of {@link convert}. */
export interface ConvertResult {
  typ: string;
  assets: AssetUse[];
  warnings: Warning[];
  lineMap: LineMapEntry[];
  footnoteRepair?: readonly FootnoteRepairBlock[];
  /**
   * US-034 AC-2: the block images whose drawn width the conversion fixes (a
   * written size, the cover); absent when there are none. The others are
   * the compile's `<o2t-image>` facts.
   */
  images?: ImageFact[];
  /**
   * US-036 AC-5: the A4 encounter sheet's Typst source, when
   * `entries.encounterSheetFile` is on and there is something to track.
   */
  sheetTyp?: string;
  /**
   * US-052 AC-1, AC-2 (#225): the keep regions the scan found; absent when
   * there are none. #226 emits each region as one unbreakable block.
   */
  keepRegions?: import('../markers/keep').KeepRegion[];
}

/** A whole eligible block (and its heading), with the source lines of its marks. */
export interface FootnoteRepairBlock {
  first: number;
  last: number;
  marks: readonly number[];
  /** Zero-based index of the first footnote in the document. */
  firstNote: number;
  /** AC-12: the labelled heading and first line of its following paragraph. */
  stranded?: {line: number; title: string; label: string; paragraph: number};
}
