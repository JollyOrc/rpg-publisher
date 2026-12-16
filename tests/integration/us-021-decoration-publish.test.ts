import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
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

describe('US-021 AC-4 a book through Compile prints as a direct export (#78)', () => {
  // Each chapter is longer than a page, so no two start on the same one.
  const prose = (name: string): string =>
    `${name} opens.\n\n` + `${name} goes on.\n\n`.repeat(70);
  const HARBOUR = 'Pier ◆ ![[Pier Light.png]] east';
  const WATCH = '%% chapter-marginalia: Bell ![[Pier Light.png]] %%';
  const property = (text: string): string =>
    `---\nchapter-marginalia: "${text}"\n---\n`;

  /** The footers of both presets, and how many pictures were packaged. */
  const publish = async (
    notes: Record<string, string>,
    withoutCompile: boolean,
  ) => {
    const own = await publishRig({
      withoutCompile,
      prepareVault: (root) => {
        for (const [name, text] of Object.entries(notes))
          writeFileSync(join(root, `${name}.md`), text);
        writeFileSync(join(root, 'Pier Light.png'), png(30, 20));
      },
    });
    try {
      expect(await own.publish()).toMatchObject({
        kind: 'published',
        result: {complete: true},
      });
      return ['A4 Lantern Screen', 'A5 Lantern Print'].map((preset) => ({
        pages: readPdfPages(
          readFileSync(
            join(own.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
          ),
        ).map((page) => ({
          opens: /(Harbour|Watch|Fog) opens/.exec(page.text)?.[1],
          footer: page.footer,
          runs: page.footerRuns,
          images: page.footerImages,
        })),
        pictures: readdirSync(join(own.release, '_build', 'book', preset), {
          recursive: true,
        }).filter((path) => String(path).endsWith('.png')).length,
      }));
    } finally {
      own.dispose();
    }
  };

  it('with the same text, places, sizes and pictures on every page', async () => {
    const direct = await publish(
      {
        'Lantern Coast Book': `${property(HARBOUR)}# Harbour\n\n${prose('Harbour')}# Watch\n\n${WATCH}\n\n${prose('Watch')}# Fog\n\n${prose('Fog')}`,
      },
      true,
    );
    const compiledBook = await publish(
      {
        'Lantern Coast Book': '![[1 Harbour]]\n\n![[2 Watch]]\n\n![[3 Fog]]\n',
        '1 Harbour': `${property(HARBOUR)}# Harbour\n\n${prose('Harbour')}`,
        '2 Watch': `${property('Unused')}# Watch\n\n${WATCH}\n\n${prose('Watch')}`,
        '3 Fog': `# Fog\n\n${prose('Fog')}`,
      },
      false,
    );
    for (const {pages, pictures} of compiledBook) {
      const opening = (name: string) => pages.find((p) => p.opens === name);
      expect(opening('Harbour')?.footer).toMatch(/Pier.*east/u);
      expect(opening('Harbour')?.images).toHaveLength(1);
      expect(opening('Watch')?.footer).toContain('Bell');
      expect(opening('Watch')?.images).toHaveLength(1);
      expect(opening('Fog')?.footer).toMatch(/^\d+$/);
      expect(opening('Fog')?.images).toEqual([]);
      expect(pages.length).toBeGreaterThan(3);
      expect(pictures).toBe(1);
    }
    expect(compiledBook).toEqual(direct);
  }, 240_000);
});
