// US-053 AC-5, AC-7, AC-15 — keep-together, reliably, against the real
// compiler through the export run (`runExport`, so the pass loop runs as in
// Obsidian): for each source of a region written as the author writes it —
// a marker line directly under a picture line, a heading marker, an
// `o2t-keep` block, a kept callout type — every word and picture of the
// region is in the PDF and its first and last line share one page (facing
// pages off) or one spread `floor(p / 2)` (facing pages on); the heading at a
// page foot moves with its region (the 0.26.0 failure measured at G0); a
// too-long region prints all its text; 50 kept callouts on facing pages
// settle. The exported note's own key (AC-11) reaches the same emission and
// is covered in tests/plugin/us-053-note-key.test.ts.
// Source of truth: docs/user-stories/US-053-keep-together-reliably.md.
// Test plan: docs/drafts/US-053-test-plan.md. Red until US-053 is implemented
// (G2, 2026-12-08).
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import type {Warning} from '../../src/core/emit';
import type {CalloutsSettings} from '../../src/core/markers';
import {createTypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {BOOK_FONTS, BOOK_IMAGES, convertBook, filler} from '../support/book';
import {LoopbackWorker} from '../support/fake-worker';
import {readPdfPages, type PdfPage} from '../support/pdf';

const wasm = new Uint8Array(
  readFileSync(
    'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
);

class Host implements RunExportHost {
  readonly notices: string[] = [];
  readonly text = new Map<string, string>();
  readonly bytes = new Map<string, Uint8Array>();
  notice(text: string): void {
    this.notices.push(text);
  }
  async writeExportFile(path: string, text: string): Promise<void> {
    this.text.set(path, text);
  }
  async writeExportBytes(path: string, data: Uint8Array): Promise<void> {
    this.bytes.set(path, data);
  }
  async writeVaultFile(): Promise<void> {}
}

interface Exported {
  pages: PdfPage[];
  report: string;
}

/** Converts and exports `source` through `runExport` with the real compiler. */
async function exportBook(
  source: string,
  facingPages: boolean,
  callouts?: CalloutsSettings,
): Promise<Exported> {
  const result = await convertBook(source, {
    facingPages,
    ...(callouts === undefined ? {} : {extra: {callouts}}),
  });
  const compiler = createTypstCompiler({
    createWorker: () => new LoopbackWorker(),
    compilerWasm: async () => wasm,
  });
  const host = new Host();
  try {
    await runExport({
      noteName: 'Rules',
      source: {path: 'Sample/Rules.md', inVault: true},
      typ: result.typ,
      warnings: result.warnings as Warning[],
      uses: result.assets,
      readAsset: async (from: string) => BOOK_IMAGES[from] as Uint8Array,
      template: null,
      exportDir: '/out',
      settings: {...DEFAULT_WARNING_SETTINGS},
      host,
      compiler,
      fonts: [...BOOK_FONTS],
      lock: createExportLock(),
      facingPages,
    } as RunExportOptions);
  } finally {
    compiler.dispose();
  }
  const pdf = host.bytes.get('/out/Rules.pdf');
  return {
    pages: pdf === undefined ? [] : readPdfPages(pdf),
    report: host.text.get('/out/export-warnings.md') ?? '',
  };
}

const pageOf = (pages: readonly PdfPage[], needle: string): number =>
  pages.findIndex((p) => p.text.includes(needle)) + 1;
const spreadOf = (p: number): number => Math.floor(p / 2);

/**
 * A 2-picture example callout with words between the pictures, small enough
 * to fit well inside one A5 page (two 40 × 56 pt pictures plus text), so a
 * split can only come from a missing keep, never from the region's size.
 */
const EXAMPLE = [
  '> [!example] Sample Example',
  '> ![](assets/cover.png)',
  '> Between one words.',
  '> ![](assets/cover.png)',
  '> KeptEnd.',
].join('\n');

/** The four sources of a region (the own key: plugin test, same emission). */
const SOURCES: Record<string, string> = {
  'marker under a picture line': `![](assets/map.png)\n%% keep %%\n\n### Sample Skill\n\nKeptText alpha.\n\n${EXAMPLE}\n%% /keep %%`,
  'heading marker': `### Sample Skill %% keep %%\n\nKeptText alpha.\n\n${EXAMPLE}`,
  'o2t-keep block': `\`\`\`o2t-keep\n\`\`\`\n\n### Sample Skill\n\nKeptText alpha.\n\n${EXAMPLE}`,
};
const KEPT_CALLOUTS = {example: {keep: true}} as CalloutsSettings;

/** Checks AC-15 for one export: all content present, region on one page/spread. */
function expectKept(
  {pages}: Exported,
  facingPages: boolean,
  first: string,
  label: string,
): void {
  const all = pages.map((p) => p.text).join(' ');
  for (const word of [first, 'Between one', 'KeptEnd']) {
    expect(all, `${label}: ${word}`).toContain(word);
  }
  const a = pageOf(pages, first);
  const b = pageOf(pages, 'KeptEnd');
  if (facingPages) expect(spreadOf(a), label).toBe(spreadOf(b));
  else expect(a, label).toBe(b);
  // The two pictures of the example are drawn on the region's pages.
  const drawn = pages.slice(a - 1, b).reduce((n, p) => n + p.images.length, 0);
  expect(drawn, label).toBeGreaterThanOrEqual(2);
}

// SCAR-030: each export is one to six real compiles of a small book; the
// limits below are generous for a loaded machine, not a speed promise.
describe(
  'US-053 AC-15 each source of a region keeps it whole in the PDF',
  {timeout: 300_000},
  () => {
    for (const facingPages of [false, true]) {
      for (const [name, region] of Object.entries(SOURCES)) {
        it(`US-053 AC-15: ${name}, facing pages ${facingPages ? 'on' : 'off'} — all words and pictures on one ${facingPages ? 'spread' : 'page'}, at every filler length`, async () => {
          for (let n = 1; n <= 16; n++) {
            const source = `# Book\n\n${filler(n)}\n\n${region}\n\nAfter text.`;
            const out = await exportBook(source, facingPages);
            expectKept(out, facingPages, 'Sample Skill', `${name} n=${n}`);
            expect(out.report, `${name} n=${n}`).not.toMatch(
              /KEEP_(TOO_LONG|NOT_SETTLED|RECOMPILE_FAILED)/,
            );
          }
        });
      }

      it(`US-053 AC-15: kept callout type, facing pages ${facingPages ? 'on' : 'off'} — the example whole on one ${facingPages ? 'spread' : 'page'}`, async () => {
        for (let n = 1; n <= 16; n++) {
          const source = `# Book\n\n${filler(n)}\n\n${EXAMPLE}\n\nAfter text.`;
          const out = await exportBook(source, facingPages, KEPT_CALLOUTS);
          expectKept(out, facingPages, 'Sample Example', `callout n=${n}`);
        }
      });
    }
  },
);

/**
 * A region close to one page tall (three 300 × 200 pictures): Typst's own
 * sticky heading copes with small regions, but leaves the heading behind when
 * heading plus region only just fit the next page (measured at G0, 5 of 5
 * filler lengths, scratch us053-g0 case A).
 */
const BIG = [
  '### Sample Skill %% keep %%',
  '',
  'SkillText alpha words.',
  '',
  '> [!example] Example A',
  ...[0, 1, 2].flatMap((i) => [
    '> ![](assets/map.png)',
    `> Between A-${i} words words words.`,
  ]),
  '> End A.',
].join('\n');

describe(
  'US-053 AC-5 the heading moves with its region',
  {timeout: 120_000},
  () => {
    it('US-053 AC-5: a heading-marked skill near one page tall — heading and the example end share a page (facing off)', async () => {
      for (let n = 6; n <= 10; n++) {
        const source = `# One\n\n${filler(n)}\n\n${BIG}\n\n### Skill Beta\n\nAfter.`;
        const {pages, report} = await exportBook(source, false);
        expect(pageOf(pages, 'Sample Skill'), `n=${n}`).toBe(
          pageOf(pages, 'End A.'),
        );
        expect(report, `n=${n}`).not.toContain('KEEP_TOO_LONG');
      }
    });
  },
);

describe(
  'US-053 AC-7, AC-15 too long and many regions',
  {timeout: 300_000},
  () => {
    it('US-053 AC-15: a region taller than a spread → KEEP_TOO_LONG and every line printed', async () => {
      const source = `# Book\n\n### Long Skill %% keep %%\n\n${filler(80, 'Long')}\n\nLongEnd.\n\n## After\n\nAfter text.`;
      for (const facingPages of [false, true]) {
        const {pages, report} = await exportBook(source, facingPages);
        expect(report, `facing ${facingPages}`).toContain('KEEP_TOO_LONG');
        const all = pages.map((p) => p.text).join(' ');
        for (let i = 0; i < 80; i += 7) {
          expect(all, `facing ${facingPages} Long ${i}`).toContain(
            `Long ${i} `,
          );
        }
        expect(all).toContain('LongEnd.');
      }
    });

    it('US-053 AC-7: 50 kept callouts of varying size on facing pages — each on one spread or warned, never KEEP_NOT_SETTLED', async () => {
      let source = '# Book\n\n';
      for (let i = 0; i < 50; i++) {
        source += `${filler(1 + ((i * 7) % 4), `P${i}`)}\n\n> [!example] Ex${i}x\n`;
        for (let k = 0; k <= i % 2; k++) {
          source += `> ![500](assets/map.png)\n> Mid${i}x${k} words.\n`;
        }
        source += `> End${i}x.\n\n`;
      }
      const {pages, report} = await exportBook(source, true, KEPT_CALLOUTS);
      expect(report).not.toContain('KEEP_NOT_SETTLED');
      expect(report).not.toContain('KEEP_RECOMPILE_FAILED');
      for (let i = 0; i < 50; i++) {
        const a = pageOf(pages, `Ex${i}x`);
        const b = pageOf(pages, `End${i}x.`);
        expect(a, `Ex${i}`).toBeGreaterThan(0);
        expect(spreadOf(a), `Ex${i}`).toBe(spreadOf(b));
      }
    });
  },
);
