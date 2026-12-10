import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    passWithNoTests: true,
    // Same as Obsidian2Typst #182: Vitest's 5 s default times out tests when
    // the machine is busy (several full runs at once), which checks the
    // machine, not the product. Speeds a story promises are its own assertions.
    testTimeout: 30_000,
  },
});
