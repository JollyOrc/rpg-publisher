// Warnings collected while the emitters write Typst. Pure: no Obsidian, Node,
// or I/O imports.

/** A conversion problem with its place in the source note (US-006). */
export interface Warning {
  /** Code from docs/technical/warning-codes.md. */
  code: string;
  message: string;
  /** 1-based line of the source note. */
  line: number;
}

/** US-034 AC-2: a block image drawn: its path as Typst reads it, its width. */
export interface ImageFact {
  file: string;
  widthMm: number;
}

/**
 * US-001 AC-9, AC-15 | US-015 AC-12: collects the warnings of one export.
 *
 * One instance per export; the emitters call `warn` for a problem and
 * `commentDropped` for every removed HTML comment. `finish()` returns the
 * warnings sorted by line (stable, so the order of occurrence breaks ties)
 * plus the single `COMMENT_DROPPED` summary. It does not change the context,
 * so it can be called more than once.
 */
export class EmitContext {
  private readonly warnings: Warning[] = [];
  private comments = 0;
  private firstCommentLine = 0;
  private fitImage = false;
  private sizedImage = false;
  private placedPicture = false;
  private fitFlows = 0;
  private columnStretches = 0;
  private dropCap = false;
  private readonly fixed: ImageFact[] = [];

  /** Reports one warning. */
  warn(code: string, message: string, line: number): void {
    this.warnings.push({code, message, line});
  }

  /** Counts a dropped HTML comment; the summary names the first one's line. */
  commentDropped(line: number): void {
    if (this.comments === 0 || line < this.firstCommentLine) {
      this.firstCommentLine = line;
    }
    this.comments += 1;
  }

  /** Records that an image was placed with the `fit-image` helper. */
  markFitImagePlaced(): void {
    this.fitImage = true;
  }

  /** True when a placed image needs the `fit-image` helper (US-015 AC-2). */
  get fitImagePlaced(): boolean {
    return this.fitImage;
  }

  /** US-016 AC-1: record that a placed image needs the sized-image helper. */
  markSizedImagePlaced(): void {
    this.sizedImage = true;
  }

  /** US-016 AC-1: whether the preamble needs the sized-image helper. */
  get sizedImagePlaced(): boolean {
    return this.sizedImage;
  }

  /** RPG Publisher US-019 AC-14: records a picture on a page of its own. */
  markPicturePlaced(): void {
    this.placedPicture = true;
  }

  /** RPG Publisher US-019 AC-14: whether the preamble needs `o2t-place`. */
  get picturePlaced(): boolean {
    return this.placedPicture;
  }

  /**
   * US-028 AC-3: the number of the next `o2t-fit-N` label (1, 2, …); one
   * counter per export, so the labels follow the document order (rule 7).
   */
  nextFitLabel(): number {
    this.fitFlows += 1;
    return this.fitFlows;
  }

  /**
   * US-034 AC-2: records an image whose drawn width is fixed by its call (a
   * cover or a `bleed` picture filling the sheet); the helpers that size an image during layout
   * record `<o2t-image>` in the compile instead.
   */
  fixedImage(file: string, widthMm: number): void {
    this.fixed.push({file, widthMm});
  }

  /** US-034 AC-2: the fixed-width images, in the order they were written. */
  get fixedImages(): readonly ImageFact[] {
    return this.fixed;
  }

  /** US-028 AC-3: true when an image was written with the `fit-flow` call. */
  get fitFlowPlaced(): boolean {
    return this.fitFlows > 0;
  }

  /** RPG Publisher US-018 AC-9: records that a column stretch was written. */
  markColumnsPlaced(): number {
    // US-018 AC-5 (#62): the stretch's number, its balance key.
    this.columnStretches += 1;
    return this.columnStretches - 1;
  }

  /** RPG Publisher US-018 AC-9: true when the body has a column stretch (the preamble then has its helper and gap). */
  get columnsPlaced(): boolean {
    return this.columnStretches > 0;
  }

  /** RPG Publisher US-021 AC-5: records that a drop-cap opening was written. */
  markDropCapPlaced(): void {
    this.dropCap = true;
  }

  /** RPG Publisher US-021 AC-5: whether the preamble needs `o2t-drop-cap`. */
  get dropCapPlaced(): boolean {
    return this.dropCap;
  }

  /** The warnings of the export, ordered by line, with the comment summary. */
  finish(): Warning[] {
    const result = [...this.warnings];
    if (this.comments > 0) {
      result.push({
        code: 'COMMENT_DROPPED',
        message:
          this.comments === 1
            ? '1 HTML comment dropped'
            : `${this.comments} HTML comments dropped`,
        line: this.firstCommentLine,
      });
    }
    return result.sort((a, b) => a.line - b.line);
  }
}
