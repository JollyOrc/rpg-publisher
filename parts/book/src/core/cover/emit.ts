// US-011 AC-4, AC-5: the Typst text of the cover pages. Pure core.
//
// Transforms used (shared-utility register): typstString (the image path).
import {typstString} from '../emit/typst-string';
import {formatMm} from '../layout/page-setup';

/**
 * The cover page margin: the slug (US-009 AC-11) or 0pt without one. A half
 * that is not kept off is not given (RPG Publisher US-023 AC-14: a half
 * Book does not write is the template's; with no template both are kept off,
 * as the cover always was).
 */
const page = (
  slug: number | undefined,
  numberingNone: boolean,
  off: {header: boolean; footer: boolean},
): string =>
  `#page(margin: ${slug === undefined || slug === 0 ? '0pt' : formatMm(slug)}${off.header ? ', header: none' : ''}${off.footer ? ', footer: none' : ''}${numberingNone ? ', numbering: none' : ''})`;

/** What the cover pages are written from (`emitCoverPages`). */
export interface CoverPagesOptions {
  path: string;
  blankPageAfter: boolean;
  /** The slug in mm (US-009 AC-9, AC-11); the page margin keeps it empty. */
  slug?: number;
  /**
   * US-019 AC-3: with folios on, the cover pages get `numbering: none`, so a
   * PDF viewer lists them without a page label. Default false: the text is as
   * before (US-011 AC-4; AC-8 of US-019).
   */
  numberingNone?: boolean;
  /**
   * US-026 AC-3: false before front matter: the pages count from the cover
   * (roman `iii` on the colophon) and the first chapter resets the counter.
   * Default true: the text is as before.
   */
  resetCounter?: boolean;
  /**
   * RPG Publisher US-023 AC-12: the cover has a header or footer of its own
   * (an override of the `cover` part): its pages keep the page margins of a
   * body page, so the header and the footer stand where a body page's do, and
   * the picture is the page's background inside the slug, where it was. The
   * pages are given neither `header: none` nor `footer: none`: the rule of
   * the furniture decides what they print.
   */
  furniture?: boolean;
  /** AC-14: the halves whose `none` the cover keeps (default both). */
  off?: {header: boolean; footer: boolean};
}

/**
 * The cover page, the blank page when asked for, and the reset of the page
 * counter; with a slug both pages have it as margin (US-009 AC-11). The reset comes after the last front page, so the first body page
 * has the value 1 (measured: before the blank page it would be 2).
 */
export function emitCoverPages(options: CoverPagesOptions): string {
  const numbering = options.numberingNone === true ? ', numbering: none' : '';
  if (options.furniture === true) {
    const slug =
      options.slug === undefined || options.slug === 0
        ? null
        : formatMm(options.slug);
    const image = `image(${typstString(options.path)}, width: 100%, height: 100%, fit: "cover")`;
    const lines = [
      `#page(background: ${slug === null ? image : `pad(${slug}, ${image})`}${numbering})[]`,
    ];
    if (options.blankPageAfter)
      lines.push(`#page(${numbering.slice(2)})[]`);
    if (options.resetCounter !== false) lines.push('#counter(page).update(1)');
    return lines.join('\n');
  }
  const PAGE = page(
    options.slug,
    options.numberingNone === true,
    options.off ?? {header: true, footer: true},
  );
  const lines = [
    `${PAGE}[`,
    `  #image(${typstString(options.path)}, width: 100%, height: 100%, fit: "cover")`,
    ']',
  ];
  if (options.blankPageAfter) lines.push(`${PAGE}[]`);
  if (options.resetCounter !== false) lines.push('#counter(page).update(1)');
  return lines.join('\n');
}
