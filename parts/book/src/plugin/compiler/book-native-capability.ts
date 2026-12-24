// US-024 AC-6: where the Community build offers Native Typst. A cell is added
// only with a passed manual check (M30) and its row in the `native` job of
// .github/workflows/release.yml; tests/unit/us-024-native-release.test.ts
// holds the two lists together.
declare const RPGP_INTERNAL_NATIVE_CELL: string | undefined;
export const VERIFIED_COMMUNITY_CELLS: readonly string[] = ['darwin-arm64'];

/** US-024 AC-1/6: admit proven Community cells or the exact compiled-in validation cell. */
export function nativeBookAvailable(platform: string, arch: string): boolean {
  const cell = `${platform}-${arch}`;
  return (
    VERIFIED_COMMUNITY_CELLS.includes(cell) ||
    (typeof RPGP_INTERNAL_NATIVE_CELL !== 'undefined' &&
      RPGP_INTERNAL_NATIVE_CELL === cell)
  );
}
