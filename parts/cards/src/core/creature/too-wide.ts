// RPG Publisher US-008 AC-3 (owner's decision 8, 2026-12-11): the warning for a
// statblock table column that is too narrow on a card even at 6 pt, read from
// the `<o2t-statblock>` facts that Book's statblock helper writes when it draws
// on a card (`tables: ((name, size, wide),)`). Pure; returns the warnings and
// reports nothing (SCAR-038).
import type {CardWarning, SkillCard} from '../skill/read';
import type {CreatureCard} from './read';

/** The label of Book's statblock facts in the compiled sheet. */
export const STATBLOCK_LABEL = 'o2t-statblock';

/** Book's code, passed on as its other statblock codes are (not kind-prefixed). */
const CODE = 'STATBLOCK_VALUE_TOO_WIDE';

/** The band and wide column labels of one fact, in row order; null for a fact of another shape. */
function wideOf(value: unknown): {band: string; wide: string[]} | null {
  if (typeof value !== 'object' || value === null) return null;
  const {band, tables} = value as Record<string, unknown>;
  if (typeof band !== 'string' || !Array.isArray(tables)) return null;
  const wide: string[] = [];
  for (const t of tables as unknown[]) {
    const list =
      typeof t === 'object' && t !== null
        ? (t as Record<string, unknown>).wide
        : undefined;
    if (!Array.isArray(list)) continue;
    for (const label of list as unknown[])
      if (typeof label === 'string') wide.push(label);
  }
  return {band, wide};
}

/**
 * RPG Publisher US-008 AC-3: the `STATBLOCK_VALUE_TOO_WIDE` warnings of a
 * compiled sheet, in card order. A creature card with a statblock is matched
 * to the facts whose band is its name (the band the run asks Book for); its
 * wide labels, each once, in fact and row order, give one warning with the
 * card's path and the detail `"<band>": <labels joined by ", ">` (Book's
 * message). A card drawn again (a repeated fact) warns once; a fact of another
 * shape is ignored.
 */
export function tooWideWarnings(
  facts: readonly unknown[],
  cards: readonly (SkillCard | CreatureCard)[],
): CardWarning[] {
  const byBand = new Map<string, string[]>();
  for (const raw of facts) {
    const fact = wideOf(raw);
    if (fact === null || fact.wide.length === 0) continue;
    const labels = byBand.get(fact.band) ?? [];
    for (const label of fact.wide)
      if (!labels.includes(label)) labels.push(label);
    byBand.set(fact.band, labels);
  }
  const warnings: CardWarning[] = [];
  for (const card of cards) {
    if (!('statblock' in card) || card.statblock === null) continue;
    const labels = byBand.get(card.name);
    if (labels === undefined) continue;
    warnings.push({
      code: CODE,
      path: card.path,
      detail: `"${card.name}": ${labels.join(', ')}`,
    });
  }
  return warnings;
}
