import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {readPdfPages} from '../../parts/book/tests/support/pdf';
import {
  AFTER,
  BEFORE,
  SPREAD,
  expectPair,
  harbourBook,
  harbourTable,
  warningReason,
} from '../../parts/book/tests/support/rpgp-us-020-spread';
import {
  COMPILED_NOTE,
  PRESETS_FOLDER,
} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

describe('RPG Publisher US-020 AC-7 Publish Game spread', () => {
  let vaultRoot = '';
  let rig: Awaited<ReturnType<typeof publishRig>>;
  let compiled: string;

  beforeAll(async () => {
    rig = await publishRig({
      prepareVault: (root) => {
        vaultRoot = root;
        writeFileSync(join(root, 'Lantern Coast Book.md'), harbourBook());
        for (const [name, trim, facing] of [
          ['A5 Lantern Print', 'A5', true],
          ['A4 Lantern Screen', 'A4', false],
        ] as const) {
          writeFileSync(
            join(root, PRESETS_FOLDER, name + '.md'),
            [
              '---',
              'schemaVersion: 1',
              'page:',
              '  trimSize: ' + trim,
              '  facingPages: ' + facing,
              '---',
              '',
            ].join('\n'),
          );
        }
      },
    });
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    compiled = readFileSync(join(vaultRoot, COMPILED_NOTE), 'utf8');
  }, 240_000);
  afterAll(() => rig?.dispose());

  const warning = (preset: string) =>
    readFileSync(
      join(rig.release, '_build', 'book', preset, 'export-warnings.md'),
      'utf8',
    );

  it('carries the marker through Compile (guard)', () => {
    expect(compiled).toMatch(/%% spread %%\s+\| DockHead1/);
  });

  it('places the facing preset table on two pages without a fallback warning', () => {
    const print = readPdfPages(
      readFileSync(
        join(rig.release, 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf'),
      ),
    );
    expectPair(print, 2);
    expect(print[0]?.text).toContain(BEFORE);
    expect(print[3]?.text).toContain(AFTER);
    expect(warning('A5 Lantern Print')).not.toMatch(/spread|facing pages/i);
  });

  it('keeps the single-page preset table ordinary and warns with its source line', () => {
    const screen = readPdfPages(
      readFileSync(
        join(rig.release, 'Lantern Coast 1.2.0 - A4 Lantern Screen.pdf'),
      ),
    );
    expect(screen).toHaveLength(1);
    expect(screen[0]?.text).toContain(
      'DockHead1 DockHead2 DockHead3 DockHead4 DockHead5',
    );
    expect(screen[0]?.text).toContain(AFTER);
    const line =
      compiled.split('\n').findIndex((row) => row.includes(SPREAD)) + 1;
    const tableLine =
      compiled.split('\n').findIndex((row) => row.includes('| DockHead1')) + 1;
    warningReason(
      warning('A4 Lantern Screen'),
      /facing|single.page/i,
      line,
      tableLine,
    );
  });
});

it('RPG Publisher US-020 AC-6: Publish Game carries the measured overheight warning from the bundled worker', async () => {
  let vaultRoot = '';
  const rig = await publishRig({
    prepareVault: (root) => {
      vaultRoot = root;
      writeFileSync(
        join(root, 'Lantern Coast Book.md'),
        harbourBook(harbourTable(5, 45)),
      );
      writeFileSync(
        join(root, PRESETS_FOLDER, 'A5 Lantern Print.md'),
        '---\nschemaVersion: 1\npage:\n  trimSize: A5\n  facingPages: true\n---\n',
      );
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    const file = 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf';
    const pages = readPdfPages(readFileSync(join(rig.release, file)));
    expect(pages[0]?.text).toContain(
      'DockHead1 DockHead2 DockHead3 DockHead4 DockHead5',
    );
    expect(pages.map((page) => page.text).join(' ')).toContain('DockRow45Col5');
    const compiled = readFileSync(join(vaultRoot, COMPILED_NOTE), 'utf8');
    const marker =
      compiled.split('\n').findIndex((line) => line.includes(SPREAD)) + 1;
    const tableLine =
      compiled.split('\n').findIndex((line) => line.includes('| DockHead1')) +
      1;
    const report = readFileSync(
      join(
        rig.release,
        '_build',
        'book',
        'A5 Lantern Print',
        'export-warnings.md',
      ),
      'utf8',
    );
    warningReason(report, /height|too tall|fit/i, marker, tableLine);
  } finally {
    rig.dispose();
  }
}, 240_000);
