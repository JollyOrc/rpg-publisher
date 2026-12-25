// US-016 AC-11: the names the plugin's preamble defines. Pure core.

/**
 * US-016 | AC-11, US-017 | AC-6: Every name a preamble rule defines with
 * `#let` (`fit-image` of US-003, `callout` and `callout-styles` of US-016,
 * `glossary-term` of US-017, `running-text` and `running-title` of US-019,
 * `page-ref` of US-018, `first-round` of US-004 AC-11, `o2t-blank` of US-025, `o2t-part` of US-026, `fit-flow`
 * of US-028 with its labels' prefix `o2t-fit` and `o2t-fit-decision`, and
 * its hints `o2t-fit-hints` and `o2t-fit-pinned`, AC-17; `o2t-statblock`, `o2t-sb-box` of
 * US-030 AC-15; `o2t-wrap`, `o2t-atoms` of US-030 AC-16a (#139); `o2t-entries`, `o2t-entry-mark`, `o2t-entry-end`, `o2t-even`,
 * `o2t-fitted` of US-031; `o2t-continued` of US-032; `o2t-chapter-header`, `o2t-section-end`, `o2t-tail-header` (#139) of US-033; `o2t-box-size`,
 * `o2t-box-rows`, `o2t-icon`, `o2t-cell` shared by US-030 and US-036;
 * `o2t-sheet`, `o2t-sheet-row` of US-036; `o2t-encounter`, `o2t-encounter-row`
 * of US-043; `o2t-details`, `o2t-detail-icon`
 * of US-038; `o2t-place`, `o2t-placed-on` of RPG Publisher US-019; `o2t-heading-decor`,
 * `o2t-marginalia`, `o2t-marginalia-image`, `o2t-folio-row`, `o2t-furniture-title`,
 * `o2t-roles`, `o2t-in`, `o2t-in-tail`, `o2t-in-glossary`, `o2t-bare`, `o2t-header-slots`,
 * `o2t-footer-slots`, `o2t-full-off` (RPG Publisher US-023: which parts a page belongs to),
 * `o2t-drop-cap`, `o2t-cap-atoms`, `o2t-callout-icon` of RPG Publisher US-021; `o2t-margin` of Book US-009 AC-15, #118: the one reader of the page margins). The
 * preamble comes
 * after the template import, so these replace a template's definition of the
 * same name; `templateWarnings` reports it. A text check in the US-016 tests
 * fails when the preamble defines a name that is not in this list.
 */
export const PLUGIN_NAMES: readonly string[] = Object.freeze([
  'callout',
  'callout-styles',
  'first-round',
  'fit-flow',
  'fit-image',
  'glossary-term',
  'o2t-atoms',
  'o2t-bare',
  'o2t-blank',
  'o2t-box-rows',
  'o2t-box-size',
  'o2t-callout-icon',
  'o2t-cap-atoms',
  'o2t-cell',
  'o2t-chapter-header',
  'o2t-continued',
  'o2t-detail-icon',
  'o2t-details',
  'o2t-drop-cap',
  'o2t-encounter',
  'o2t-encounter-row',
  'o2t-entries',
  'o2t-entry-end',
  'o2t-entry-mark',
  'o2t-even',
  'o2t-footer-slots',
  'o2t-full-off',
  'o2t-fit',
  'o2t-fit-decision',
  'o2t-keep-start',
  'o2t-keep-end',
  'o2t-keep-over',
  'o2t-keep-pos',
  'o2t-keep-pre',
  'o2t-fit-hints',
  'o2t-fit-pinned',
  'o2t-fitted',
  'o2t-folio-row',
  'o2t-furniture-title',
  'o2t-header-slots',
  'o2t-heading-decor',
  'o2t-icon',
  'o2t-in',
  'o2t-in-glossary',
  'o2t-in-tail',
  'o2t-margin',
  'o2t-marginalia',
  'o2t-marginalia-image',
  'o2t-marginalia-small',
  'o2t-marginalia-picture',
  'o2t-part',
  'o2t-place',
  'o2t-placed-on',
  'o2t-roles',
  'o2t-sb-box',
  'o2t-section-end',
  'o2t-sheet',
  'o2t-sheet-row',
  'o2t-sized-image',
  'o2t-statblock',
  'o2t-tail-header',
  'o2t-wrap',
  'page-ref',
  'running-text',
  'running-title',
]);
