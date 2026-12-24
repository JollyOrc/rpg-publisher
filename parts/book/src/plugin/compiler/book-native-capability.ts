// RPG Publisher #122: the Community matrix stays closed until #123 records evidence.
declare const RPGP_INTERNAL_NATIVE_CELL: string | undefined;
const VERIFIED_COMMUNITY_CELLS: readonly string[] = [];

/** US-024 AC-1/6: admit proven Community cells or the exact compiled-in validation cell. */
export function nativeBookAvailable(platform: string, arch: string): boolean {
  const cell = `${platform}-${arch}`;
  return (
    VERIFIED_COMMUNITY_CELLS.includes(cell) ||
    (typeof RPGP_INTERNAL_NATIVE_CELL !== 'undefined' &&
      RPGP_INTERNAL_NATIVE_CELL === cell)
  );
}
