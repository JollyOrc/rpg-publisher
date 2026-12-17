// US-017: heading rules. Holds the rule names, the built-in mapping and the
// one function that brings a heading text or a mapping key into the form in
// which the two are compared (SCAR-017: the parser of the preset field and the
// matcher of the conversion both use it). Pure: no Obsidian, Node, or I/O
// imports.

import {nameFold} from '../../../../../src/core/merge/name-key';

/**
 * US-017 AC-1, US-026 AC-1: the rule a heading text maps to: a glossary
 * section, the colophon, the back notes; `none` switches it off.
 */
export type HeadingRule =
  'glossary' | 'colophon' | 'back-notes' | 'entries' | 'none';

/** US-017 AC-1: heading texts mapped to rules, as written in the preset. */
export type HeadingRulesSettings = Readonly<Record<string, HeadingRule>>;

/** US-017 AC-1: the rule names a preset may use. */
export const HEADING_RULE_NAMES: readonly HeadingRule[] = Object.freeze([
  'glossary',
  'colophon',
  'back-notes',
  // US-031 AC-1: an entries chapter (no built-in key, G0-C1).
  'entries',
  'none',
]);

/**
 * US-017 | AC-1: The built-in mapping (decided by the user 2026-10-19). It
 * is used for every key the preset does not name; a preset entry with the
 * same comparison form ({@link headingRuleKey}) replaces it.
 */
export const BUILTIN_HEADING_RULES: HeadingRulesSettings = Object.freeze({
  Glossary: 'glossary',
  // US-026 AC-1 (decision 2): the book parts.
  Colophon: 'colophon',
  'Back notes': 'back-notes',
});

/**
 * US-017 | AC-1, AC-2: The comparison form of a heading text or a key.
 *
 * Transforms, all of them (SCAR-001): (0) the text is put in Unicode NFC, so
 * a combined and a separate accent agree (RPG Publisher #95; every other
 * name comparison of Book does the same), (1) every run of white space
 * becomes one blank, (2) leading and trailing blanks are removed, (3) the text
 * is lower-cased with `toLowerCase` (no locale rules). (1) and (2) are the form
 * that `visibleText` of US-002 already gives a heading (decided by the user
 * 2026-10-19: `Tidal   Basin` matches `Tidal Basin`), so a key written by
 * hand compares equal to the heading it names. Never fails; `""` stays `""`.
 */
export function headingRuleKey(text: string): string {
  return nameFold(text).replace(/\s+/g, ' ').trim();
}
