// RPG Publisher #95, #98: the one place that puts a name in the form in which
// names are compared. All three parts and the shell import it; nothing else
// calls `.normalize(` (a text check in each part's `rpgp-issue-98-*` test
// keeps it so). Owner's rules (2026-12-17): names compare in Unicode NFC, the
// output keeps the author's spelling, and the exact spelling wins.

/**
 * US-3.1 | "Unicode forms" (Compile; #95, #98): the form in which every name
 * is compared: Unicode NFC. `É` typed precomposed (c3 89) and `E` + U+0301
 * (45 cc 81), as some backup, zip and sync tools store a file name, are the
 * same name; so are the property keys, setting keys and font names the two
 * forms spell. Only compares: the text that is printed is the author's, as
 * written. Case is not touched here (see `nameFold`). Never fails; `''` stays
 * `''`.
 */
export function nameKey(text: string): string {
  return text.normalize('NFC');
}

/**
 * US-3.1 | "Unicode forms" (#98): `nameKey` and lower case, the form of a
 * name that is compared without regard to case (a property key, a callout
 * type, a font family, a link). Lower case is `toLowerCase`, no locale rules.
 */
export function nameFold(text: string): string {
  return nameKey(text).toLowerCase();
}
