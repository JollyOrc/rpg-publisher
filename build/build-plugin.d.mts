// Types of build-plugin.mjs for the type-checked tests (SCAR-044).

/** The two parts that embed fonts. */
export type FontPart = 'book' | 'cards';

/** The union of both parts' font files, one entry per name. */
export function fontUnion(): Map<string, Uint8Array>;

/** The font files `part` embeds, in its order. */
export function fontSet(part: FontPart): {name: string; bytes: Uint8Array}[];

/** Where each shared `embedded:` module comes from. */
export const EMBEDDED_PATHS: Readonly<
  Record<FontPart, Readonly<Record<string, string>>>
>;

/** The part an importing file belongs to. */
export function partOf(importer: string): FontPart;

/** Writes styles.css next to main.js. */
export function writeStyles(outfile: string): void;

/** Builds main.js (and styles.css beside it). */
export function buildPlugin(options: {
  outfile: string;
  logLevel?: 'silent' | 'error' | 'warning' | 'info';
  /** US-024 (#122): the OS-architecture cell of an internal Native candidate; never set for the Community build. */
  internalNativeCell?: string;
}): Promise<{report: unknown; size: number}>;
