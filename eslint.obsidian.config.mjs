// US-007 AC-1: Obsidian's own guideline rules, as the community directory's
// automatic review runs them, over the plugin's own sources (the shell and
// the three parts). Tests, build scripts and bundles are left out, as the
// review leaves them out. Run from the project root: `npm run lint:obsidian`.
import {defineConfig, globalIgnores} from 'eslint/config';
import obsidianmd from 'eslint-plugin-obsidianmd';

export default defineConfig([
  globalIgnores([
    '**/node_modules',
    '**/dist',
    '**/main.js',
    '**/tests/**',
    '**/*.test.ts',
    '**/build/**',
    '**/spikes/**',
    '**/fixtures/**',
    '**/*.mjs',
    '**/*.cjs',
    '**/*.config.ts',
    'scars/**',
    'parts/*/scars/**',
    'parts/compile/plugin/scars/**',
    'manual/**',
    'docs/**',
    'parts/*/docs/**',
    'parts/compile/plugin/docs/**',
    'parts/*/releases/**',
    'parts/compile/plugin/releases/**',
    'parts/*/manifest.json',
    'parts/*/package.json',
    'parts/*/LICENSE',
    'parts/compile/plugin/manifest.json',
    'parts/compile/plugin/package.json',
    'parts/compile/plugin/LICENSE',
  ]),
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {parserOptions: {projectService: true}},
  },
  {
    // The shell's plugin code is typed by tsconfig.build.json.
    files: ['src/plugin/**/*.ts'],
    languageOptions: {
      parserOptions: {projectService: false, project: './tsconfig.build.json'},
    },
  },
]);
