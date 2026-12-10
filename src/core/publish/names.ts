// US-006 AC-2 (D7 as decided 2026-12-10): the names of the release files and
// vault copies, from four templates. Every placeholder is optional, in any
// order; the filled name is cleaned to a safe file name. Written with #3 (the
// Publish section of the settings tab checks and shows the templates); the
// rest of the publish core comes with #5.

export type TemplateKey =
  'releaseBookName' | 'releaseCardsName' | 'vaultBookName' | 'vaultCardsName';
export type Templates = Record<TemplateKey, string>;

export const DEFAULT_TEMPLATES: Readonly<Templates> = {
  releaseBookName: '<title> <version> - <preset>',
  releaseCardsName: '<title> <version> - <deck> cards',
  vaultBookName: '<title> - <preset>',
  vaultCardsName: '<deck> cards',
};
export type TemplateKind = 'book' | 'cards';

/** Which kind of file each template names. */
export const TEMPLATE_KIND: Readonly<Record<TemplateKey, TemplateKind>> = {
  releaseBookName: 'book',
  releaseCardsName: 'cards',
  vaultBookName: 'book',
  vaultCardsName: 'cards',
};

const PLACEHOLDERS: Readonly<Record<TemplateKind, readonly string[]>> = {
  book: ['title', 'version', 'preset'],
  cards: ['title', 'version', 'deck'],
};

export interface NameValues {
  title: string;
  version: string;
  preset?: string;
  deck?: string;
}

const PLACEHOLDER = /<([^<>]*)>/g;
const UNSAFE = /[/\\:*?"<>|]/g;

/** A value or the template's text, made safe for a file name. */
const clean = (text: string): string => text.replace(UNSAFE, '');

/** Runs of spaces to one, ends trimmed, leading dots removed. */
const tidy = (text: string): string =>
  text.replace(/\s+/g, ' ').trim().replace(/^\.+/, '').trim();

/**
 * US-006 | AC-1: one value (a title, a version, a preset or deck name) made
 * safe for a file or folder name (SCAR-001), by four transforms in this
 * order: removes `/\:*?"<>|`; turns runs of white space into one space;
 * trims both ends; removes leading dots (and trims again).
 */
export const cleanName = (text: string): string => tidy(clean(text));

/**
 * US-006 | AC-2: the file name from `template` and `values`, with `.pdf`.
 * Filled values are cleaned before they are put in, so a value is never read
 * as a placeholder (SCAR-009); the joined name is tidied as a whole (SCAR-010).
 */
export function fillTemplate(template: string, values: NameValues): string {
  const filled = template
    .split(PLACEHOLDER)
    .map((piece, i) => {
      if (i % 2 === 0) return clean(piece);
      const value = (values as unknown as Record<string, string | undefined>)[
        piece
      ];
      return cleanName(value ?? '');
    })
    .join('');
  return `${tidy(filled)}.pdf`;
}

/**
 * US-006 | AC-2: why `template` cannot be saved, or null. An unknown
 * placeholder names the allowed ones; a template that is empty once cleaned
 * is refused.
 */
export function checkTemplate(
  template: string,
  kind: TemplateKind,
): string | null {
  const allowed = PLACEHOLDERS[kind];
  for (const [, name] of template.matchAll(PLACEHOLDER)) {
    if (!allowed.includes(name ?? ''))
      return `unknown placeholder <${name}>; use ${allowed.map((p) => `<${p}>`).join(', ')}`;
  }
  if (tidy(clean(template.replace(PLACEHOLDER, '$1'))) === '')
    return 'name template is empty';
  return null;
}
