// #200: values and checks that several parts of the core share, defined once.
// A leaf module: it imports nothing. Pure: no Obsidian, Node, or I/O imports.

/**
 * #200 (US-009 AC-7, US-012): true for a length in millimetres or points: a
 * finite number of zero or more. A number written as text is not a length.
 */
export function isLength(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * #200: a colour written `#rrggbb` (six hexadecimal digits, either case),
 * nothing else: no short form, no name, no space.
 */
export const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

/** #200 (US-034, US-028): millimetres in one inch. */
export const MM_PER_INCH = 25.4;
