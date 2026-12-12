// US-001 … US-004: checks that need the merged plugin (old code moved in).
// Written at G2 as named todos; each is filled in by the ticket that makes
// it possible (assigned at G3, SCAR-044). Invented fixtures only (SCAR-035).
import {describe, expect, it} from 'vitest';
import {createHash} from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {COMMANDS} from '../../src/core/merge/commands';
import {importOnce, type ImportIo} from '../../src/plugin/settings-import';
import {
  createWorkerCore,
  type Post,
} from '../../src/plugin/compiler/worker-core';
import {buildPlugin, fontSet} from '../../build/build-plugin.mjs';
import {gzipBase64} from '../../parts/book/build/embed.mjs';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {createWorkerCore as createBookCore} from '../../parts/book/src/plugin/compiler/worker-core';
import {convert} from '../../parts/book/src/core/convert';
import {openPdf} from '../../parts/book/src/core/pdf/reader';
import {readPdfPages} from '../../parts/book/tests/support/pdf';
import {FakeIndex, SETTINGS} from '../../parts/book/tests/support/convert';
import {createCompiler as createCardsCompiler} from '../../parts/cards/src/plugin/compiler';
import {createWorkerCore as createCardsCore} from '../../parts/cards/src/plugin/compiler/worker-core';
import {createStatblockTypstApi} from '../../parts/book/src/plugin/entries/typst-api';
import {ENTRIES} from '../../parts/book/tests/support/entries';
import {DEFAULT_CARDS} from '../../parts/cards/src/core/run/settings';
import {createCardsRunner} from '../../parts/cards/src/plugin/runner';
import {
  mixedDeps,
  type Recorded,
} from '../../parts/cards/tests/support/run-fixtures';

const sha256 = (path: string) =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

describe('US-002 AC-6: the old suites come along', () => {
  it.todo(
    'VC core + integration tests run against the merged code; count reported (last: unit 644, integration 1221)',
  );
  it.todo(
    'O2T core + integration tests run against the merged code; count reported (last: ~2838 / 692)',
  );
  it.todo(
    'GCC core + integration tests run against the merged code; count reported (last: 995 / 133)',
  );
});

// #4: the compiler as the bundle runs it — the one worker core (both parts),
// the compiler WASM and the font sets of the build — against the old plugins'
// own worker logic with their own font folders. Real typst.ts in Node.
const WASM = new Uint8Array(
  readFileSync(
    'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
);
/** SCAR-030: a cold typst.ts compile takes seconds; the bundle build ~20 s. */
const HEAVY = 180_000;

interface Loop {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((event: {data: unknown}) => void) | null;
  onerror: ((event: {message?: string}) => void) | null;
}

/** A worker running `core` in this process (as the parts' own test workers). */
function loop(make: (post: Post) => {handle(m: unknown): Promise<void>}): Loop {
  let ended = false;
  const w: Loop = {
    onmessage: null,
    onerror: null,
    postMessage: (m) =>
      void core
        .handle(m)
        .catch((e: unknown) => w.onerror?.({message: String(e)})),
    terminate: () => void (ended = true),
  };
  const core = make((m) =>
    queueMicrotask(() => {
      if (!ended) w.onmessage?.({data: m});
    }),
  );
  return w;
}

/** The old plugins' own font folders, in their old builds' order (sorted names). */
function oldFonts(part: 'book' | 'cards'): Uint8Array[] {
  const dir = `parts/${part}/assets/fonts`;
  return readdirSync(dir)
    .filter((n) => /\.(otf|ttf)$/.test(n))
    .sort()
    .map((n) => new Uint8Array(readFileSync(join(dir, n))));
}

/** The base font names a PDF embeds (subset tag removed), sorted. */
function pdfFonts(pdf: Uint8Array): string[] {
  const {text} = openPdf(pdf);
  const names = [
    ...text.matchAll(/\/BaseFont\s*\/(?:[A-Z]{6}\+)?([^\s/>]+)/g),
  ].map((m) => m[1] as string);
  return [...new Set(names)].sort();
}

/** What AC-5 compares: page count, text per page, fonts. */
const outline = (pdf: Uint8Array) => {
  const pages = readPdfPages(pdf);
  return {
    pages: pages.length,
    text: pages.map((p) => `${p.header}|${p.text}|${p.footer}`),
    fonts: pdfFonts(pdf),
  };
};

/** The Book part's compile, through the given worker and fonts. */
async function bookPdf(
  core: (post: Post) => {handle(m: unknown): Promise<void>},
  fonts: Uint8Array[],
  source: string,
): Promise<Uint8Array> {
  const compiler = createTypstCompiler({
    createWorker: () => loop(core),
    compilerWasm: async () => WASM,
  });
  const r = await compiler.compile({
    file: 'main.typ',
    source,
    files: {},
    fonts,
  });
  compiler.dispose();
  if (!r.ok) throw new Error(r.error);
  return r.pdf;
}

/** The Cards part's compiler service, through the given worker and font texts. */
function cardsCompiler(
  core: (post: Post) => {handle(m: unknown): Promise<void>},
  fonts: Uint8Array[],
) {
  const compilerText = gzipBase64(WASM);
  const fontTexts = fonts.map((f) => gzipBase64(f));
  return createCardsCompiler({
    startWorker: () => loop(core),
    compilerText: () => compilerText,
    fontTexts: () => fontTexts,
  });
}

/** Font lists compared by checksum: a diff of megabyte buffers never ends. */
const sums = (fonts: Uint8Array[]) =>
  fonts.map((f) => createHash('sha256').update(f).digest('hex'));

const newBookFonts = () => fontSet('book').map((f) => f.bytes);
const newCardFonts = () => fontSet('cards').map((f) => f.bytes);

/** The contract sample (Vault Compiler output) as Typst, as Book exports it. */
async function sampleTyp(): Promise<string> {
  const result = await convert({
    source: readFileSync(
      'parts/book/tests/fixtures/contract/vc-o2t-sample.md',
      'utf8',
    ),
    noteName: 'vc-o2t-sample',
    notePath: 'Sample/vc-o2t-sample.md',
    settings: SETTINGS,
    assets: new FakeIndex([]),
  });
  return result.typ;
}

describe('US-002 AC-5 / US-001 AC-6: same output as the old plugins', () => {
  it(
    'O2T fixtures: same page count, text per page and fonts as O2T 0.27.2 (existing PDF readers, clock fields removed)',
    async () => {
      // The font sets themselves: the bundle's Book set is O2T's, file for file.
      expect(sums(newBookFonts())).toEqual(sums(oldFonts('book')));
      const typ = await sampleTyp();
      const old = outline(await bookPdf(createBookCore, oldFonts('book'), typ));
      const now = outline(await bookPdf(createWorkerCore, newBookFonts(), typ));
      expect(old.pages).toBeGreaterThan(1);
      expect(old.text.join('')).toContain('Fen Hare');
      expect(now).toEqual(old);
    },
    HEAVY,
  );
  it(
    'GCC fixtures: same page count, text per page and fonts as GCC 0.7.0',
    async () => {
      expect(sums(newCardFonts())).toEqual(sums(oldFonts('cards')));
      // The composed deck of GCC's US-005 AC-12 (skill, spell, fit facts).
      const deck = async (
        core: (post: Post) => {handle(m: unknown): Promise<void>},
        fonts: Uint8Array[],
      ) => {
        const compiler = cardsCompiler(core, fonts);
        const rec: Recorded = {writes: [], notices: []};
        const deps = {
          ...mixedDeps(rec),
          compile: (source: string) => compiler.compile(source),
        };
        await createCardsRunner(deps as never).runDeck({
          path: 'Mixed Deck.md',
          name: 'Mixed Deck',
        });
        compiler.dispose();
        return rec;
      };
      const old = await deck(createCardsCore, oldFonts('cards'));
      const now = await deck(createWorkerCore, newCardFonts());
      expect(old.notices).toEqual([
        '✅ Created 3 cards on 1 page, 4 warnings. Written to /out',
      ]);
      expect(now.notices).toEqual(old.notices);
      expect(now.writes.map((w) => w.path)).toEqual(
        old.writes.map((w) => w.path),
      );
      expect(now.writes[1]!.text).toBe(old.writes[1]!.text);
      expect(outline(now.writes[0]!.bytes!)).toEqual(
        outline(old.writes[0]!.bytes!),
      );
    },
    HEAVY,
  );
  // #1: the Compile part's own suite (tests/integration/us-9.7-contract-sample)
  // compiles the sample notes and compares with this fixture byte for byte;
  // this pins the fixture to the one of VC 0.30.0, so that comparison is
  // still the one VC 0.30.0 made.
  it('VC fixture vc-o2t-sample.md: the compiled note of VC 0.30.0, unchanged (hash)', () => {
    const hash =
      '478b1ce539bc87cf3f7f162076727427a60a30a360afd05cc39fe682363bf1b4';
    expect(
      sha256('parts/compile/tests/fixtures/contract/vc-o2t-sample.md'),
    ).toBe(hash);
    expect(sha256('parts/book/tests/fixtures/contract/vc-o2t-sample.md')).toBe(
      hash,
    );
  });
});

describe('US-002 AC-3, AC-4: each part keeps its worker behaviour', () => {
  it(
    'Book preview, word-gap scan and font info answer through the one worker; Cards font coverage too',
    async () => {
      const compiler = createTypstCompiler({
        createWorker: () => loop(createWorkerCore),
        compilerWasm: async () => WASM,
      });
      const source = '= Lantern Coast\nThe lamps are lit.\n';
      const request = {
        file: 'main.typ',
        source,
        files: {},
        fonts: newBookFonts(),
      };
      const vector = await compiler.compileVector(request);
      expect(vector.ok).toBe(true);
      const pdf = await compiler.compile(request);
      if (!pdf.ok) throw new Error(pdf.error);
      // A scan worker starts with `scan`, not `init`: the Book part's.
      expect(
        await compiler.scanWordGaps(pdf.pdf, {maxWordGap: 3, entries: []}),
      ).toEqual([]);
      const faces = await compiler.fontInfo([newBookFonts()[0]!]);
      expect(faces[0]?.[0]?.family).toMatch(/DejaVu Sans Mono/);
      compiler.dispose();
      // Cards' coverage answer: its own fonts first (Libertinus, RPGAwesome).
      const cards = cardsCompiler(createWorkerCore, newCardFonts());
      const coverage = await cards.coverage();
      cards.dispose();
      if (!coverage.ok) throw new Error(coverage.message);
      expect(coverage.faces.map((f) => f.family)).toEqual([
        ...Array(4).fill('Libertinus Serif'),
        'rpg-awesome',
      ]);
    },
    HEAVY,
  );
});

describe('US-002 AC-1, AC-2: one compiler', () => {
  it(
    'main.js embeds the compiler WASM once and the renderer WASM once; size ≤ 18,364,590 + 1,500,000 bytes (amended 2026-12-12, US-009 #25)',
    async () => {
      // SCAR-047: built into a private temp folder, not over the repo's main.js.
      const dir = mkdtempSync(join(tmpdir(), 'rpgp-build-'));
      const outfile = join(dir, 'main.js');
      const {size} = await buildPlugin({outfile, logLevel: 'error'});
      expect(size).toBeLessThanOrEqual(18_364_590 + 1_500_000);
      const main = readFileSync(outfile, 'utf8');
      // A stretch from inside each embedded text (gzip headers are alike).
      const count = (text: string) => {
        const probe = text.slice(5_000, 5_200);
        expect(probe).toHaveLength(200);
        return main.split(probe).length - 1;
      };
      const wasm = (pkg: string, file: string) =>
        gzipBase64(
          new Uint8Array(
            readFileSync(`node_modules/@myriaddreamin/${pkg}/pkg/${file}`),
          ),
        );
      expect(
        count(wasm('typst-ts-web-compiler', 'typst_ts_web_compiler_bg.wasm')),
      ).toBe(1);
      expect(
        count(wasm('typst-ts-renderer', 'typst_ts_renderer_bg.wasm')),
      ).toBe(1);
      const union = new Map(
        [...fontSet('book'), ...fontSet('cards')].map((f) => [f.name, f.bytes]),
      );
      expect([...union.keys()].sort()).toEqual([
        'DejaVuSansMono-Bold.ttf',
        'DejaVuSansMono.ttf',
        'LibertinusSerif-Bold.otf',
        'LibertinusSerif-BoldItalic.otf',
        'LibertinusSerif-Italic.otf',
        'LibertinusSerif-Regular.otf',
        'RPGAwesome.ttf',
      ]);
      for (const [name, bytes] of union)
        expect(count(gzipBase64(bytes)), name).toBe(1);
      // One worker source, serving both parts.
      expect(main.split('// rpg-publisher-worker').length - 1).toBe(1);
      expect(main).not.toMatch(/\/\/ (o2t|gcc)-worker/);
    },
    HEAVY,
  );
  it(
    'a book export without card icons embeds no RPGAwesome (PDF font list); a card run with icons does',
    async () => {
      const book = await bookPdf(
        createWorkerCore,
        newBookFonts(),
        '= Lantern Coast\nThe lamps are lit. `ROLL 2d6`\n',
      );
      const bookFonts = pdfFonts(book);
      // SCAR-028: the reader sees the fonts that are there.
      expect(bookFonts.some((f) => f.startsWith('LibertinusSerif'))).toBe(true);
      expect(bookFonts.some((f) => f.startsWith('DejaVuSansMono'))).toBe(true);
      expect(bookFonts.some((f) => /rpg/i.test(f))).toBe(false);
      const cards = cardsCompiler(createWorkerCore, newCardFonts());
      const r = await cards.compile(
        'Acid #text(font: "rpg-awesome")[\u{e900}]\n',
      );
      cards.dispose();
      expect(r.message).toBeUndefined();
      const cardFonts = pdfFonts(r.pdf!);
      expect(cardFonts.some((f) => /rpg/i.test(f))).toBe(true);
      expect(cardFonts.some((f) => f.startsWith('LibertinusSerif'))).toBe(true);
    },
    HEAVY,
  );
});

describe('US-001 AC-4, AC-8, AC-10', () => {
  // #2: the parts' own suites pin the old conditions (run-menu-deck,
  // us-008-adapters, us-029-menu-prefix); this pins the section everywhere.
  it('file, editor and image menus: every item of every part is in the rpg-publisher section', () => {
    const sites: [string, number][] = [
      ['parts/compile/plugin/src/main.ts', 2],
      ['parts/cards/src/plugin/ui.ts', 1],
    ];
    for (const [file, items] of sites) {
      const src = readFileSync(file, 'utf8');
      expect(src.match(/\.addItem\(/g)?.length, file).toBe(items);
      expect(src.match(/\.setSection\(MENU_SECTION\)/g)?.length, file).toBe(
        items,
      );
    }
    const book = readFileSync('parts/book/src/plugin/main.ts', 'utf8');
    expect(book).not.toMatch(/'obsidian2typst'/);
    expect(book.match(/MENU_SECTION/g)?.length).toBeGreaterThanOrEqual(5);
  });
  it('every command a part registers has an entry in COMMANDS (US-001 AC-2)', () => {
    const ids = (file: string, re: RegExp) =>
      [...readFileSync(file, 'utf8').matchAll(re)].map((m) => m[1]);
    const registered = [
      ...ids(
        'parts/compile/plugin/src/main.ts',
        /addCommand\(\{\s*id: '([^']+)'/g,
      ).map((id) => `obsidian-vault-compiler:${id}`),
      ...ids(
        'parts/book/src/plugin/main.ts',
        /addCommand\(\{\s*id: '([^']+)'/g,
      ).map((id) => `obsidian2typst:${id}`),
      ...ids('parts/cards/src/plugin/commands.ts', /\bid: '([^']+)'/g).map(
        (id) => `game-card-creator:${id}`,
      ),
    ];
    expect(registered).toHaveLength(9);
    const known = COMMANDS.map((c) => c.was);
    for (const was of registered) expect(known, was).toContain(was);
  });
  it('creature cards get the statblock from the Book part; answer equals fixture o2t-statblock-answer.json', async () => {
    const kept = readFileSync(
      'parts/book/tests/fixtures/contract/o2t-statblock-answer.json',
      'utf8',
    );
    const rig = creatureRig();
    await rig.runner.runSelection([
      {path: 'creatures/Fen Hare.md', isFolder: false},
    ]);
    // The answer Cards received is the Book part's, and it is the contract.
    expect(rig.answers).toHaveLength(1);
    expect(asKept(rig.answers[0])).toBe(kept);
    // The run used it: the sheet carries its data, the compile its files.
    const answer = rig.answers[0] as {data: string; files: unknown[]};
    expect(rig.compiles[0]!.source).toContain(answer.data);
    expect(rig.compiles[0]!.extra?.files).toEqual(answer.files);
    expect(rig.notices.at(-1)).toMatch(/^✅ Created 1 card on 1 page/);
    expect(rig.presets).toEqual([null]);
  });
  it('US-006 step 5 (D9): a publish card run uses cards-preset, a normal run the active preset', async () => {
    const rig = creatureRig();
    await rig.runner.runForPublish({
      items: [{path: 'creatures/Fen Hare.md', isFolder: false}],
      name: 'Creatures',
      outputFolder: '/rel/_build/cards',
      cardsPreset: 'A5 Lantern Print',
    });
    await rig.runner.runSelection([
      {path: 'creatures/Fen Hare.md', isFolder: false},
    ]);
    expect(rig.presets).toEqual(['A5 Lantern Print', null]);
    expect(rig.compiles[0]!.source).toContain('[GRIT]');
    expect(rig.compiles[1]!.source).not.toContain('[GRIT]');
    expect(rig.compiles[1]!.source).toContain('label: [STATE]');
  });
  it.todo(
    'text check: write calls only in the one writer per target root (SCAR-017, SCAR-033)',
  );
});

// #3: a vault folder on disk (SCAR-047: a private temp folder per test) with
// the three old plugins' files; values invented (SCAR-035).
const OLD = {
  'obsidian-vault-compiler': {
    version: '0.30.0',
    data: {outputFolder: 'Out', entryMarkerKeys: 'grit, attacks'},
  },
  obsidian2typst: {
    version: '0.27.2',
    data: {
      schemaVersion: 1,
      activePreset: 'A5 Lantern',
      lastExportFolders: {'A5 Lantern': '/Users/x/Desktop/LC'},
    },
  },
  'game-card-creator': {
    version: '0.7.0',
    data: {
      kindRules: [{folder: 'Cards/Spells', kind: 'spell'}],
      outputFolder: '/Users/x/Vaults/LC/Out',
      selection: ['Cards/Spells/Glow.md'],
    },
  },
};

function vault(): {root: string; io: ImportIo; reads: string[]} {
  const root = mkdtempSync(join(tmpdir(), 'rpgp-import-'));
  for (const [id, {version, data}] of Object.entries(OLD)) {
    const dir = join(root, '.obsidian', 'plugins', id);
    mkdirSync(dir, {recursive: true});
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({id, version}));
    writeFileSync(join(dir, 'data.json'), JSON.stringify(data, null, 2));
  }
  writeFileSync(
    join(
      root,
      '.obsidian/plugins/game-card-creator/data-before-settings-screen.json',
    ),
    '{"outputFolder": "old"}',
  );
  mkdirSync(join(root, '.obsidian/plugins/rpg-publisher'));
  const reads: string[] = [];
  const io: ImportIo = {
    configDir: '.obsidian',
    ownDir: '.obsidian/plugins/rpg-publisher',
    // RPG Publisher US-007 AC-12: a missing parent answers false, as the
    // adapter does (the import now asks for Obsidian2Typst/presets).
    exists: async (p) =>
      existsSync(join(root, p, '..')) &&
      readdirSync(join(root, p, '..')).includes(p.split('/').pop()!),
    read: async (p) => {
      reads.push(p);
      return readFileSync(join(root, p), 'utf8');
    },
    save: async (d) =>
      writeFileSync(
        join(root, '.obsidian/plugins/rpg-publisher/data.json'),
        JSON.stringify(d, null, 2),
      ),
    notice: () => undefined,
    today: () => '2026-12-11',
  };
  return {root, io, reads};
}

/** Every file of the old plugins' folders with its checksum. */
function oldSums(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of Object.keys(OLD)) {
    const dir = join(root, '.obsidian', 'plugins', id);
    for (const f of readdirSync(dir)) out[`${id}/${f}`] = sha256(join(dir, f));
  }
  return out;
}

describe('US-003 AC-1, AC-2: import once, old files untouched', () => {
  it('first start with the three old data.json files: imported; old files checksum-equal afterwards (SCAR-018)', async () => {
    const {root, io} = vault();
    const before = oldSums(root);
    const notices: string[] = [];
    expect(await importOnce({...io, notice: (t) => notices.push(t)})).toBe(
      true,
    );
    expect(oldSums(root)).toEqual(before);
    expect(Object.keys(before)).toHaveLength(7);
    const data = JSON.parse(
      readFileSync(
        join(root, '.obsidian/plugins/rpg-publisher/data.json'),
        'utf8',
      ),
    );
    expect(data.compile.outputFolder).toBe('Out');
    expect(data.compile.startingFile).toBe('index2compile.md');
    expect(data.book.activePreset).toBe('A5 Lantern');
    expect(data.cards.kindRules).toEqual([
      {folder: 'Cards/Spells', kind: 'spell'},
    ]);
    expect(data.cards.selection).toEqual(['Cards/Spells/Glow.md']);
    expect(data.publish.confirmReplace).toBe(true);
    expect(data.imported).toEqual({
      compile: 'obsidian-vault-compiler 0.30.0',
      book: 'obsidian2typst 0.27.2',
      cards: 'game-card-creator 0.7.0',
      date: '2026-12-11',
    });
    expect(notices).toEqual([
      'RPG Publisher imported settings: Compile from Obsidian Vault Compiler 0.30.0, Book from Obsidian2Typst 0.27.2, Cards from Game Card Creator 0.7.0.',
    ]);
  });

  it('second start: no import, even when an old file changed', async () => {
    const {root, io, reads} = vault();
    await importOnce(io);
    const own = join(root, '.obsidian/plugins/rpg-publisher/data.json');
    const first = readFileSync(own, 'utf8');
    writeFileSync(
      join(root, '.obsidian/plugins/obsidian-vault-compiler/data.json'),
      '{"outputFolder": "Changed"}',
    );
    reads.length = 0;
    expect(await importOnce(io)).toBe(false);
    expect(reads).toEqual([]);
    expect(readFileSync(own, 'utf8')).toBe(first);
  });

  it('GCC data-before-settings-screen.json is never read', async () => {
    const {io, reads} = vault();
    await importOnce(io);
    expect(reads.length).toBe(6);
    expect(reads.filter((p) => p.includes('data-before'))).toEqual([]);
  });
});

describe('US-004 AC-2, AC-3', () => {
  // The parts' tab code is the old plugins' own, unchanged since #1 (proved
  // byte-equal to the old repositories then): how fields save, the section
  // resets with their Cancel-first question and the dialogs stay as they were.
  // Re-pinned 2026-12-11 for US-007 (#9, #10): Book's tab lost a type cast,
  // Cards' tab and commit pass the vault's config folder (AC-4); the diffs
  // were read, the save behaviour is unchanged.
  // Re-pinned 2026-12-12 for US-010 (#31): Book's tab asks
  // `window.requestAnimationFrame` for its scroll frame (one line); the diff
  // was read, the save behaviour is unchanged.
  it('each part keeps its save behaviour (VC/O2T on Enter or blur, GCC on change)', () => {
    const pinned: [string, string][] = [
      [
        'parts/compile/plugin/src/settings-tab.ts',
        'a2c08f8881c3705e0f780b80d307aa251f8c706a6aaed8b314ed7fbd7d852854',
      ],
      [
        'parts/compile/plugin/src/settings-layout.ts',
        '5c066ff2448affc75d42786d5329d68e20e05294ce67b681ac7bb7c88d7d4b2a',
      ],
      [
        'parts/book/src/plugin/settings/settings-tab.ts',
        'bb74fb6a8b8777bd75f4ec36048819604651cc660fd65c1cc9620e8958f5beb3',
      ],
      [
        'parts/cards/src/plugin/settings/tab.ts',
        '76fe5de9bef352ec70c00b4429ac6a0c2961322262ae16b8b65e57f7b4fb5fa3',
      ],
      [
        'parts/cards/src/plugin/settings/commit.ts',
        'ca705892139d553fd83626e5e9a664c3479546bb0a672b6e626837be889daabc',
      ],
    ];
    for (const [file, hash] of pinned) expect(sha256(file), file).toBe(hash);
    // Each part's tab is drawn by its own display() inside the one tab.
    const tab = readFileSync('src/plugin/settings-tab.ts', 'utf8');
    expect(tab).toMatch(/tab\.containerEl = box;\s*tab\.display\(\);/);
    const main = readFileSync('src/plugin/main.ts', 'utf8');
    expect(main).toMatch(
      /part\.addSettingTab = \(partTab: PluginSettingTab\): void =>\s*tab\.addPart\(key, partTab\)/,
    );
  });

  it('"More options" in compile, export and card dialogs scrolls the tab to that part', () => {
    const flat = (f: string) => readFileSync(f, 'utf8').replace(/\s+/g, ' ');
    // Each dialog's More options reaches its part's openOwnSettings …
    expect(flat('parts/compile/plugin/src/compile-dialog.ts')).toMatch(
      /this\.close\(\); this\.host\.openOwnSettings\(\);/,
    );
    expect(flat('parts/book/src/plugin/main.ts')).toMatch(
      /openSettings: \(\) => this\.openOwnSettings\(\)/,
    );
    expect(flat('parts/cards/src/plugin/main.ts')).toMatch(
      /openSettings: this\.openOwnSettings,/,
    );
    expect(flat('parts/cards/src/plugin/run-dialog/deps.ts')).toMatch(
      /input\.openSettings === undefined \? openSettingsTab\(input\.app, input\.pluginId\) : input\.openSettings\(\)/,
    );
    // … which the shell replaces, for every part, with the one tab at its heading.
    expect(flat('src/plugin/main.ts')).toMatch(
      /\.openOwnSettings = \(\) => tab\.openAt\(key\);/,
    );
    expect(flat('src/plugin/settings-tab.ts')).toMatch(
      /openTabById\(this\.plugin\.manifest\.id\);[\s\S]*this\.headings\.get\(part\)\?\.scrollIntoView/,
    );
  });
});

/** The Fen Hare of Book's US-046 AC-2 input, as a vault note (invented). */
const FEN_HARE_NOTE = [
  '---',
  'vigour: 11',
  'might: 4',
  'wits: 2',
  'speed: 5',
  'attacks:',
  '  - "Kick: 2d6"',
  '  - "**Bite**: 1d6"',
  'skills:',
  '  - Quick Step',
  '  - Keen Nose',
  'tags:',
  '  - beast',
  '---',
  'Fen hares are quick and shy.',
  '',
].join('\n');

/** The answer as Book's kept file writes it (its US-046 AC-2). */
const asKept = (answer: unknown): string =>
  JSON.stringify(
    answer,
    (_k, v: unknown) =>
      v instanceof Uint8Array ? {base64: Buffer.from(v).toString('base64')} : v,
    2,
  ) + '\n';

/**
 * US-001 AC-8: the Cards runner with the Book part's real statblock answer
 * (its `createStatblockTypstApi`, as `statblockSourceFor` builds it), over
 * two presets: the active one (US-030's example entries) and
 * `A5 Lantern Print` (the same, the track labelled `GRIT`). Compile is recorded.
 */
function creatureRig() {
  const rig = {
    answers: [] as unknown[],
    presets: [] as (string | null)[],
    compiles: [] as {source: string; extra?: {files?: unknown[]}}[],
    notices: [] as string[],
  };
  const grit = {
    ...ENTRIES,
    statblock: {...ENTRIES.statblock, trackLabel: 'GRIT'},
  };
  const source = (preset: string | null) => {
    rig.presets.push(preset);
    const api = createStatblockTypstApi({
      settings: async () => ({
        entries: preset === 'A5 Lantern Print' ? grit : ENTRIES,
      }),
      readIconBytes: async (path) =>
        new TextEncoder().encode(
          `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${path} --></svg>`,
        ),
      fonts: async () => [],
    });
    return {
      version: 1 as const,
      ...api,
      statblockTypst: async (
        data: Record<string, unknown>,
        options?: {heading?: string},
      ) => {
        const answer = await api.statblockTypst(data, options);
        rig.answers.push(answer);
        return answer;
      },
    };
  };
  const runner = createCardsRunner({
    settings: async () => ({
      ...DEFAULT_CARDS,
      kindRules: [{folder: 'creatures', kind: 'creature'}],
      outputFolder: '/out',
    }),
    vaultRoot: () => '/v',
    configDir: () => '.obsidian',
    readNote: async () => FEN_HARE_NOTE,
    resolve: () => null,
    notesNamed: () => [],
    notesBelow: () => [],
    statblockApi: source,
    compile: async (source: string, extra?: {files?: unknown[]}) => {
      rig.compiles.push({source, ...(extra === undefined ? {} : {extra})});
      return {
        pdf: new Uint8Array([37, 80, 68, 70]),
        facts: [{i: 0, size: 7, fits: true, dropped: []}],
      };
    },
    isFile: async () => false,
    writerFor: (folder: string) => ({
      root: folder,
      exists: async () => false,
      isFile: async () => false,
      ensureFolder: async () => undefined,
      writeBytes: async () => undefined,
      writeText: async () => undefined,
    }),
    confirmReplace: async () => true,
    notice: (text: string) => void rig.notices.push(text),
  } as never);
  return {...rig, runner};
}
