// US-023 AC-9, AC-16: one picture reached by two paths is copied once. Pure:
// the bytes come from the caller's reader, nothing is read here.

import {nameKey} from '../../../../../src/core/merge/name-key';

/** The vault as {@link findIdenticalFiles} reads it. */
export interface IdenticalIndex {
  /** Every file of the vault by path. */
  readonly files: readonly string[];
  /** The first `length` bytes of one file; may reject. */
  readHead(path: string, length?: number): Promise<Uint8Array>;
  /** The size of one file in bytes, without reading it; undefined if unknown. */
  sizeOf?(path: string): number | undefined;
}

const extensionOf = (path: string): string => {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
};

const same = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, i) => byte === b[i]);

/**
 * US-023 AC-9, AC-16 | SCAR-046: for each wanted picture that lies outside the
 * folder of the note (it would be copied to `assets/_external/`), the first
 * file of that folder (sorted by name) with the same extension and the same
 * bytes, as a map from the picture's path to that file's path.
 *
 * Why: Compile copies a vault picture into its own `assets/` folder next to the
 * compiled note, so a header picture written as a vault path and the same
 * picture in a chapter marginalia reach the book by two paths; with this map
 * the resolver copies one file and the Typst names it once. A note at the vault
 * root has no outside files, so nothing is read. A read that fails is no match.
 * Same input, same map (rule 7).
 *
 * RPG Publisher #115: sizes are compared before bytes, so a file is read only
 * when its size is the picture's, or one of the two sizes is unknown; the
 * picture itself only when there is such a file. The files are read one after
 * the other and none is kept: at most the picture and one other are held.
 */
export async function findIdenticalFiles(
  index: IdenticalIndex,
  notePath: string,
  wanted: readonly string[],
): Promise<Map<string, string>> {
  const dir = notePath.includes('/')
    ? nameKey(notePath.slice(0, notePath.lastIndexOf('/')))
    : '';
  const result = new Map<string, string>();
  if (dir === '') return result;
  const prefix = `${dir}/`;
  const keys = new Set(wanted.map((path) => nameKey(path)));
  const outside = [...new Set(index.files)].filter(
    (path) => keys.has(nameKey(path)) && !nameKey(path).startsWith(prefix),
  );
  if (outside.length === 0) return result;
  const inside = [...new Set(index.files)]
    .filter((path) => nameKey(path).startsWith(prefix))
    .sort((a, b) =>
      nameKey(a) < nameKey(b) ? -1 : nameKey(a) > nameKey(b) ? 1 : 0,
    );
  const bytes = (path: string): Promise<Uint8Array | null> =>
    index.readHead(path, Number.MAX_SAFE_INTEGER).catch(() => null);
  for (const path of outside) {
    const size = index.sizeOf?.(path);
    const candidates = inside.filter((other) => {
      if (extensionOf(other) !== extensionOf(path)) return false;
      const theirs = index.sizeOf?.(other);
      return size === undefined || theirs === undefined || theirs === size;
    });
    if (candidates.length === 0) continue;
    const own = await bytes(path);
    if (own === null || own.length === 0) continue;
    for (const other of candidates) {
      const theirs = await bytes(other);
      if (theirs !== null && same(own, theirs)) {
        result.set(path, other);
        break;
      }
    }
  }
  return result;
}
