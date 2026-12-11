// US-006 steps 3–6 (#6): the publish core's `Parts` port over the three
// parts. Each part is reached through one entry made for publishing (Compile
// `compileForPublish`, Book `exportForPublish`, Cards `runForPublish`), which
// asks nothing and saves no setting (AC-10). This module only does I/O
// (reads the files the parts wrote, counts PDF pages with Book's reader);
// every decision is in `src/core/publish` (SCAR-031). No Obsidian import:
// the integration test runs it over the parts' real logic in Node.
import {readFile, stat} from 'node:fs/promises';
import {openPdf} from '../../../parts/book/src/core/pdf/reader';
import {pageObjects} from '../../../parts/book/src/core/pdf/text';
import {
  waitIndexed,
  type Clock,
  type FileStamp,
} from '../../core/publish/index-wait';
import type {Platform} from '../../core/publish/paths';
import type {
  BookResult,
  CardsRequest,
  CardsResult,
  CompileResult,
  Parts,
} from '../../core/publish/run';
import {warningsLink} from '../../core/publish/wiring';

/** Book's publish outcome (`parts/book/src/plugin/publish-export.ts`). */
export type BookOutcome =
  | {
      ok: true;
      pdf: string;
      sheet: string;
      warningsNote: string;
      warnings: number;
    }
  | {ok: false; reason: string};

/** Cards' publish outcome (`parts/cards/src/plugin/runner.ts`). */
export type CardsOutcome =
  | {
      ok: true;
      pdf: string;
      warningsFile: string;
      pages: number;
      warnings: number;
    }
  | {ok: false; reason: string};

/** The three parts' publish entries and what the index and the disk say. */
export interface PartHandles {
  compile(start: string): Promise<CompileResult>;
  exportBook(request: {
    notePath: string;
    preset: string;
    folder: string;
  }): Promise<BookOutcome>;
  runCards(request: {
    deck?: {path: string; name: string};
    items?: {path: string; isFolder: boolean}[];
    name: string;
    outputFolder: string;
    /** US-006 step 5 (D9): the book preset of the statblock look. */
    cardsPreset: string;
  }): Promise<CardsOutcome>;
  /** The index's view of a vault file (null while it has no entry). */
  indexStamp(vaultPath: string): FileStamp | null;
  /** The file as written on disk, in the index's units (null: missing). */
  diskStamp(vaultPath: string): Promise<FileStamp | null>;
  /** Absolute path of a vault path. */
  absolute(vaultPath: string): string;
  platform: Platform;
  clock: Clock;
}

/** US-006 step 3: the most the run waits for the index (10 s). */
export const INDEX_WAIT_MS = 10_000;

/** The page count of a PDF on disk, with Book's tested reader (SCAR-028). */
export async function pdfPages(path: string): Promise<number | null> {
  try {
    return pageObjects(openPdf(new Uint8Array(await readFile(path)))).length;
  } catch {
    return null;
  }
}

const exists = async (path: string): Promise<boolean> =>
  stat(path).then(
    () => true,
    () => false,
  );

const noteName = (path: string): string =>
  (path.split('/').pop() ?? path).replace(/\.md$/i, '');

/** US-006 steps 3–6: the `Parts` the run is given. */
export function publishParts(h: PartHandles): Parts {
  return {
    compile: (start) => h.compile(start),

    async waitIndexed(notePath) {
      const file = await h.diskStamp(notePath);
      if (file === null) return false;
      return waitIndexed(
        () => h.indexStamp(notePath),
        file,
        INDEX_WAIT_MS,
        h.clock,
      );
    },

    async exportBook(request): Promise<BookResult> {
      const r = await h.exportBook({
        notePath: request.notePath,
        preset: request.preset,
        folder: request.buildDir,
      });
      if (!r.ok) return r;
      const pdf = await stat(r.pdf);
      const hasSheet = await exists(r.sheet);
      const sheetStat = hasSheet ? await stat(r.sheet) : null;
      return {
        ok: true,
        pdf: r.pdf,
        sheet: hasSheet ? r.sheet : null,
        pages: (await pdfPages(r.pdf)) ?? 0,
        bytes: pdf.size,
        sheetPages: hasSheet ? await pdfPages(r.sheet) : null,
        sheetBytes: sheetStat?.size ?? null,
        warnings: r.warnings,
        warningsLink: (await exists(r.warningsNote))
          ? warningsLink(r.warningsNote, h.platform)
          : null,
      };
    },

    async makeCards(request: CardsRequest): Promise<CardsResult> {
      const r = await h.runCards({
        ...(request.deck !== undefined
          ? {deck: {path: request.deck, name: noteName(request.deck)}}
          : {items: [{path: request.folder ?? '', isFolder: true}]}),
        name: request.name,
        outputFolder: request.buildDir,
        cardsPreset: request.cardsPreset,
      });
      if (!r.ok) return r;
      return {
        ok: true,
        pdf: r.pdf,
        pages: r.pages,
        bytes: (await stat(r.pdf)).size,
        warnings: r.warnings,
        warningsLink: warningsLink(r.warningsFile, h.platform),
      };
    },

    async statExtra(file) {
      const path = h.absolute(file);
      const bytes = (await stat(path)).size;
      return {
        pages: /\.pdf$/i.test(file) ? await pdfPages(path) : null,
        bytes,
      };
    },
  };
}
