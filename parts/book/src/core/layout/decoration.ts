// RPG Publisher US-021 (#49): the decoration settings of a preset note. Types
// only; read by presets/parse.ts, drawn by emit/decoration.ts. Pure: no
// Obsidian, Node, or I/O imports.

/** AC-1: what one heading level gets. */
export interface HeadingDecoration {
  /** One glyph after the heading text. */
  ornament?: string;
  /** True for a line below the heading, as wide as its text area or column. */
  rule?: boolean;
}

/** AC-1, AC-5: the preset group `decoration`; absent parts draw nothing. */
export interface DecorationSettings {
  /** By heading level, 1 to 6. */
  headings?: Readonly<Record<number, HeadingDecoration>>;
  /** AC-5: the heading levels whose opening paragraph gets a drop cap. */
  dropCaps?: {levels: readonly number[]};
}
