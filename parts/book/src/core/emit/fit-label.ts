// US-028 AC-5: the label of the image fit decisions, in a module of its own
// so that the compiler worker can read it without the image emitter. Pure: no
// Obsidian, Node, or I/O imports.

/** US-028 AC-5: the label of the decisions the plugin reads back. */
export const FIT_DECISION_LABEL = 'o2t-fit-decision';

/**
 * US-034 AC-2: the label of the drawn-width fact of a block image
 * (`(file, widthMm)`), written by every helper that sizes an image during
 * layout (`fit-image`, `fit-flow`, the entry slots' `o2t-fitted`); the
 * worker queries it (this file keeps the worker's imports small).
 */
export const IMAGE_FACT_LABEL = 'o2t-image';

/**
 * US-052 AC-5 (#227): the labels of a keep region's start and end records,
 * `(line, spread, page)` written around the unbreakable block; the worker
 * queries them and a region whose start and end spread differ is too long.
 */
export const KEEP_START_LABEL = 'o2t-keep-start';
export const KEEP_END_LABEL = 'o2t-keep-end';
/** US-053 AC-7b (#235): the pre record before a region's break line. */
export const KEEP_PRE_LABEL = 'o2t-keep-pre';

/**
 * RPG Publisher US-021 | AC-3 (#77): the label of the fact `(line, pt)` that
 * the folio row writes on each page where it shrank below the readable size.
 */
export const MARGINALIA_SMALL_LABEL = 'o2t-marginalia-small';

/**
 * RPG Publisher US-019 | AC-5: the label of the metadata on the page of a
 * placed picture; read only by the preamble's own header and footer.
 */
export const PLACE_LABEL = 'o2t-place';

/** US-021 AC-10: the picture height available at a marginalia declaration. */
export const MARGINALIA_PICTURE_LABEL = 'o2t-marginalia-picture';
