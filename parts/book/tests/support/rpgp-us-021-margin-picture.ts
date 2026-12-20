// Test support for RPG Publisher US-021 AC-8 (#99): the callout margin picture.
// - `pictures`: a reader of the pictures a PDF draws, per page, through every
//   open `cm` (Typst nests a box's and a `place`'s offsets in `q … Q` levels,
//   and `PdfPage.images` reads only the last matrix before `Do`). A test
//   reader (SCAR-028): its own check is the first describe block of
//   rpgp-us-021-margin-picture-pdf.test.ts, on a page whose picture's place is
//   known.
// - the measures AC-8 states, in points and millimetres.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {
  contentTokens,
  openPdf,
  type PdfFile,
} from '../../src/core/pdf/reader';
import {pageObjects} from '../../src/core/pdf/text';
import {png} from './images';

/** Millimetres to points. */
export const PT = 72 / 25.4;

/** A picture drawn on a page: bounds in points from the left and top edge. */
export interface Picture {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
/** `m` applied first, then `n` (PDF row-vector order). */
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];

function contentOf(file: PdfFile, page: number): string {
  const dict = file.object(page);
  const array = /\/Contents\s*\[([^\]]*)\]/.exec(dict);
  if (array !== null)
    return [...(array[1] ?? '').matchAll(/(\d+)\s+0\s+R/g)]
      .map((m) => file.stream(Number(m[1])))
      .join('\n');
  const one = /\/Contents\s+(\d+)\s+0\s+R/.exec(dict);
  return one === null ? '' : file.stream(Number(one[1]));
}

/**
 * RPG Publisher US-021 AC-8: the pictures (`Do` of an image) of each page in
 * stream order. The unit square of the picture goes through the composed
 * matrices of the open `q` levels; `top` and `bottom` count from the page's
 * top edge.
 */
export function pictures(pdf: Uint8Array): Picture[][] {
  const file = openPdf(pdf);
  return pageObjects(file).map((page) => {
    const height = Number(
      /\/MediaBox\s*\[\s*0\s+0\s+[\d.]+\s+([\d.]+)\s*\]/.exec(
        file.object(page),
      )?.[1],
    );
    const out: Picture[] = [];
    const stack: Matrix[] = [];
    let ctm: Matrix = IDENTITY;
    let nums: number[] = [];
    for (const token of contentTokens(contentOf(file, page))) {
      if (token.t !== 'op') continue;
      if (/^-?[\d.]+$/.test(token.v)) {
        nums.push(Number(token.v));
        continue;
      }
      if (token.v === 'q') stack.push(ctm);
      else if (token.v === 'Q') ctm = stack.pop() ?? IDENTITY;
      else if (token.v === 'cm' && nums.length >= 6)
        ctm = times(nums.slice(-6) as Matrix, ctm);
      else if (token.v === 'Do') {
        const [a, b, c, d, e, f] = ctm;
        out.push({
          left: Math.min(e, e + a),
          right: Math.max(e, e + a),
          top: height - Math.max(f, f + d),
          bottom: height - Math.min(f, f + d),
          width: Math.hypot(a, b),
          height: Math.hypot(c, d),
        });
      }
      nums = [];
    }
    return out;
  });
}

/**
 * The height of a picture of `lines` lines of a title of `size` pt in
 * Libertinus Serif bold, in points: N × cap height + (N − 1) × leading
 * (AC-8: measured with Typst 0.14.2 — 10 pt: 1 → 2.28 mm, 1.5 → 4.56 mm,
 * 3 → 11.41 mm; 8 pt: 3 → 9.13 mm). The cap height is 0.645 em and Typst's
 * default leading 0.65 em; these two numbers reproduce all four values. A
 * template that sets its own leading changes the height with it (AC-8):
 * pass it as `leadingEm`.
 */
export const lineHeight = (
  lines: number,
  size = 10,
  leadingEm = LEADING_EM,
): number => size * (lines * CAP_EM + (lines - 1) * leadingEm);
const CAP_EM = 0.645;
const LEADING_EM = 0.65;
/** The cap height of a title of `size` pt, in points. */
export const capHeight = (size = 10): number => size * CAP_EM;

/** What the heights of AC-8 are compared with: ±0.1 mm. */
export const HEIGHT_TOLERANCE_MM = 0.1;
/** What places are compared with: ±0.35 pt (0.12 mm). */
export const PLACE_TOLERANCE = 0.35;

/** A vault picture path of the tests (invented, Lantern Coast). */
export const RUNE_PATH = 'Sample/assets/rune.png';
/** A vault path of a picture in the SVG form. */
export const RUNE_SVG_PATH = 'Sample/assets/rune.svg';

/** A solid PNG 40 px high whose width is `ratio` × 40: 0.25, 0.75, 0.9, 1.1. */
export const ratioPng = (ratio: number): Uint8Array =>
  png(Math.round(ratio * 40), 40);

/** The colour of the SVG of `ratioSvg`, which the paint reader finds. */
export const SVG_FILL = '#22aa66';
/** A solid SVG 40 units high whose width is `ratio` × 40. */
export const ratioSvg = (ratio: number): Uint8Array => {
  const width = Math.round(ratio * 40);
  return new TextEncoder().encode(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="40" viewBox="0 0 ${width} 40"><rect width="${width}" height="40" fill="${SVG_FILL}"/></svg>`,
  );
};

/** A valid GIF of 1 × 1 pixel (a square picture), from its bytes. */
export const gif1x1 = (): Uint8Array =>
  new Uint8Array(
    Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
  );
/** A valid lossless WebP of 1 × 1 pixel (a square picture), from its bytes. */
export const webp1x1 = (): Uint8Array =>
  new Uint8Array(
    Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64'),
  );
