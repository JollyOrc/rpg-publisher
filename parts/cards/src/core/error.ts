// #61: the one place where a caught error becomes the text of a warning or a
// notice.

/**
 * #61 (US-005 AC-4, US-004, US-008): the message of a caught error.
 *
 * An `Error` gives its `message`; anything else is turned into text with
 * `String` (`undefined` gives `undefined`). Never throws.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
