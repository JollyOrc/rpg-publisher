import eslint from '@eslint/js';
import {defineConfig, globalIgnores} from 'eslint/config';
import tseslint from 'typescript-eslint';

// The parts (parts/**) keep their own lint configs and are linted from their
// folders (`npm run lint:parts`); this one covers the new code.
export default defineConfig(
  globalIgnores([
    'node_modules/',
    'parts/',
    'main.js',
    'styles.css',
    'dist/',
    'vitest.config.ts.timestamp-*',
  ]),
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    // Architecture rule: the core knows nothing about Obsidian, Node or I/O
    // (as in the parts' own src/core).
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['obsidian', 'electron', 'node:*', 'fs', 'path'],
              message:
                'src/core must stay pure: no Obsidian, Electron, or Node imports.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['build/**/*.mjs', 'esbuild.config.mjs'],
    languageOptions: {globals: {console: 'readonly'}},
  },
);
