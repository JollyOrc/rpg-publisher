import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, expect, it} from 'vitest';
import {png} from '../../parts/book/tests/support/images';
import {readPdfPages} from '../../parts/book/tests/support/pdf';
import {COMPILED_NOTE} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

let rig: Awaited<ReturnType<typeof publishRig>>;
let compiled: string;

beforeAll(async () => {
  let vault = '';
  rig = await publishRig({
    prepareVault: (root) => {
      vault = root;
      writeFileSync(
        join(root, 'Lantern Coast Book.md'),
        '![[1 Harbour]]\n\n![[2 Watch]]\n',
      );
      writeFileSync(
        join(root, '1 Harbour.md'),
        '---\nchapter-marginalia: HarbourMark\n---\n# Harbour\n\nHarbour prose.\n',
      );
      writeFileSync(
        join(root, '2 Watch.md'),
        '# Watch\n\n%% chapter-marginalia: WatchMark ◆ ![[footer-mark.png]] %%\n\nWatch prose.\n\n![[body-mark.png]]\n',
      );
      const art = png(30, 20);
      for (const name of ['footer-mark', 'body-mark']) {
        writeFileSync(join(root, name + '.png'), art);
      }
      // The in-memory Compile rig writes Markdown only. Supply the asset
      // bytes at the paths made by its portable image links.
      const assets = join(root, 'Compiled', 'assets');
      mkdirSync(assets, {recursive: true});
      for (const name of ['footer_mark', 'body_mark']) {
        writeFileSync(join(assets, name + '.png'), art);
      }
    },
  });
  expect(await rig.publish()).toMatchObject({
    kind: 'published',
    result: {complete: true},
  });
  compiled = readFileSync(join(vault, COMPILED_NOTE), 'utf8');
}, 120_000);

afterAll(() => rig?.dispose());

it('AC-4 control: Compile preserves the comment and rewrites its image to a portable link', () => {
  expect(compiled).toMatch(
    /%% chapter-marginalia: WatchMark ◆ !\[\]\(assets\/footer_mark\.png\) %%/u,
  );
  const files = readdirSync(rig.release, {recursive: true}).map(String);
  expect(files.filter((path) => path.endsWith('body_mark.png'))).toHaveLength(
    2,
  );
});

it('AC-4: embedded chapter frontmatter is carried at the chapter heading', () => {
  expect(compiled).toMatch(/HarbourMark[\s\S]*Harbour prose/u);
  expect(compiled).toMatch(/# Harbour\b/u);
});

it.each(['A4 Lantern Screen', 'A5 Lantern Print'])(
  'AC-4: %s exports the selected chapter marginalia and footer-only asset',
  (preset) => {
    const relative = join('_build', 'book', preset);
    const files = readdirSync(join(rig.release, relative), {
      recursive: true,
    }).map(String);
    const bytes = readFileSync(
      join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
    );
    const pages = readPdfPages(bytes);
    const watch = pages.find((page) => page.text.includes('Watch prose.'));
    expect(watch?.footer).toContain('WatchMark');
    expect(watch?.text).not.toContain('WatchMark');
    expect(
      files.filter((path) => path.endsWith('footer_mark.png')),
    ).toHaveLength(1);
  },
);
