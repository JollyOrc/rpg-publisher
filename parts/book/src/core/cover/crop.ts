// US-011 AC-6: how much of the cover image Typst's `fit: "cover"` cuts away,
// and the words of the warning. Pure core.
import type {ImageSize} from '../assets';
import type {PageGeometry} from '../layout/page-setup';

/** A page size in millimetres. */
export interface PageMm {
  width: number;
  height: number;
}

/**
 * US-009 AC-11 | US-011 AC-6: the area a filling picture covers: trim plus
 * bleed, inside the slug. Shared by the cover and the `bleed` pictures (RPG
 * Publisher US-019 AC-3).
 */
export function fillArea(page: PageGeometry): PageMm {
  return {
    width: page.pageWidth - 2 * page.slug,
    height: page.pageHeight - 2 * page.slug,
  };
}

/**
 * US-034 AC-2: the drawn width in mm of a picture that fills `page`: the
 * page's width, or more when the page is relatively taller (cropped).
 */
export function fillWidth(image: ImageSize, page: PageMm): number {
  return Math.max(page.width, (page.height * image.width) / image.height);
}

/**
 * The share of the image that is cropped, in percent, rounded to one decimal:
 * `1 - min(a/b, b/a)` for the width/height ratio `a` of the image and `b` of
 * the page. Transform: rounding (half up, one decimal) is applied here, so the
 * threshold is compared against the rounded value.
 */
export function cropPercent(image: ImageSize, page: PageMm): number {
  const a = image.width / image.height;
  const b = page.width / page.height;
  const share = 1 - Math.min(a / b, b / a);
  return Math.round(share * 1000) / 10;
}

/**
 * US-011 | AC-6: Millimetres for the crop warning: at most one decimal, no
 * trailing zero, no unit. Not a Typst length (that is `formatMm` in
 * `layout/page-setup.ts`, US-009 AC-7); renamed from `formatMm` (#196).
 */
export function mmForMessage(value: number): string {
  return String(Number(value.toFixed(1)));
}

/**
 * US-011 AC-6: the text of `COVER_CROPPED`; with `what` the text of
 * `IMAGE_BLEED_CROPPED` (RPG Publisher US-019 AC-3).
 */
export function cropMessage(
  percent: number,
  image: ImageSize,
  page: PageMm,
  what = 'Cover image',
): string {
  return (
    `${what} is cropped by ${percent.toFixed(1)}% ` +
    `(image ${image.width}×${image.height} px, ` +
    `page ${mmForMessage(page.width)}×${mmForMessage(page.height)} mm)`
  );
}
