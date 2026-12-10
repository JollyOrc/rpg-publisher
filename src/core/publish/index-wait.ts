// US-006 step 3 (SCAR-022): after Compile writes the compiled note, the
// book export reads it through Obsidian's index. The run waits until the
// index shows the file as written (same time and size), at most `timeoutMs`.

export interface FileStamp {
  mtime: number;
  size: number;
}

export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

const STEP_MS = 100;

/**
 * US-006 step 3: true as soon as `probe()` (the index's view of the file)
 * matches `file`; false when it does not within `timeoutMs`.
 */
export async function waitIndexed(
  probe: () => FileStamp | null,
  file: FileStamp,
  timeoutMs: number,
  clock: Clock,
): Promise<boolean> {
  const start = clock.now();
  for (;;) {
    const seen = probe();
    if (seen !== null && seen.mtime === file.mtime && seen.size === file.size)
      return true;
    const left = timeoutMs - (clock.now() - start);
    if (left <= 0) return false;
    await clock.sleep(Math.min(STEP_MS, left));
  }
}
