import {defineConfig} from 'vitest/config';

// RPG_REF=1 runs the tests against the throwaway reference written from the
// stories (G2 proof, kept outside the repository); see docs/technical/tests.md.
const ref = process.env.RPG_REF
  ? [
      {
        find: /^.*\/src\/core\//,
        replacement: `${process.env.HOME}/Documents/Gits/scratch/rpg-publisher-ref/core/`,
      },
    ]
  : [];

export default defineConfig({
  resolve: {alias: ref},
  test: {
    include: ['tests/**/*.test.ts'],
    passWithNoTests: true,
    // As GCC and O2T (#182): 5 s default times out on a busy machine.
    testTimeout: 30_000,
  },
});
