// US-006: the publish run over a plan — the replace question (step 2, AC-4,
// SCAR-014), the steps in order, failures that do not stop the rest (AC-5,
// D11), vault copies (AC-7), the report and the notice (AC-8), progress and
// cancel (AC-11). The parts and the disk are passed in; only this module
// builds the report (SCAR-038).
import {cleanName} from './names';
import {
  reportName,
  type Artefact,
  type BookArtefact,
  type CardsArtefact,
  type Plan,
} from './plan';
import {nameFold} from '../merge/name-key';

export type CompileResult =
  {ok: true; notePath: string} | {ok: false; reason: string};
export type Failure = {ok: false; reason: string};

export type BookResult =
  | {
      ok: true;
      pdf: string;
      /** The encounter sheet, null when the preset has the A4 sheet off (US-036 AC-5). */
      sheet: string | null;
      pages: number;
      bytes: number;
      sheetPages: number | null;
      sheetBytes: number | null;
      warnings: number;
      warningsLink: string | null;
    }
  | Failure;

export type CardsResult =
  | {
      ok: true;
      pdf: string;
      pages: number;
      bytes: number;
      warnings: number;
      warningsLink: string | null;
    }
  | Failure;

export interface CardsRequest {
  deck?: string;
  folder?: string;
  name: string;
  cardsPreset: string;
  buildDir: string;
}

/** The three parts, as the run needs them (bound to the real parts in #6). */
export interface Parts {
  compile(start: string): Promise<CompileResult>;
  /** Step 3 (SCAR-022): true when Obsidian's index has the compiled note. */
  waitIndexed(notePath: string): Promise<boolean>;
  exportBook(request: {
    notePath: string;
    preset: string;
    buildDir: string;
  }): Promise<BookResult>;
  makeCards(request: CardsRequest): Promise<CardsResult>;
  /** Pages (null when not a PDF) and size of an extra. */
  statExtra(file: string): Promise<{pages: number | null; bytes: number}>;
}

/** A file made in the build folder, or a vault file. */
export type Source = {build: string} | {vault: string};

export interface Disk {
  /** Deletes this release folder's contents and this zip, nothing else (AC-4). */
  resetRelease(folder: string, zip: string): Promise<void>;
  toRelease(from: Source, name: string): Promise<void>;
  /** Writes a vault copy; creates the vault folder if missing (AC-7). */
  toVault(from: Source, path: string): Promise<void>;
  /** The release files `names` into the zip (AC-6). */
  writeZip(zip: string, names: string[]): Promise<void>;
  writeReport(
    text: string,
    releasePath: string,
    vaultPath: string,
  ): Promise<void>;
}

export interface RunUi {
  /** One line per step (AC-11). */
  progress(line: string): void;
  /** True once the author pressed Cancel; checked between artefacts. */
  cancelled(): boolean;
}

/** What exists before the run: the release folder's date, vault copies that will be replaced. */
export interface Existing {
  releaseFolderDate: string | null;
  vaultCopies: string[];
}

export interface Question {
  lines: string[];
  buttons: ['Cancel', 'Publish', "Publish, don't ask again"];
  focus: 'Cancel';
}

export interface RunResult {
  complete: boolean;
  /** Release files written. */
  files: number;
  warnings: number;
  zip: boolean;
  notice: string;
}

const label = (plan: Plan): string => `${plan.title} ${plan.version}`;

/** The vault copies that will really be replaced: not an extra that already is its copy. */
function replacedCopies(plan: Plan, existing: Existing): string[] {
  const own = new Set(
    plan.artefacts
      .filter((a) => a.part === 'extra' && a.alreadyInVaultFolder)
      .map((a) => nameFold(a.vaultPath ?? '')),
  );
  return existing.vaultCopies.filter((p) => !own.has(nameFold(p))).sort(byName);
}

const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * US-006 step 2, AC-4: the question before anything is replaced, or null
 * when nothing would be or `ask` ("Ask before replacing") is off. Cancel is
 * first and has the focus (SCAR-014).
 */
export function replaceQuestion(
  plan: Plan,
  existing: Existing,
  ask: boolean,
): Question | null {
  const copies = replacedCopies(plan, existing);
  if (!ask || (existing.releaseFolderDate === null && copies.length === 0))
    return null;
  return {
    lines: [
      `Publish ${label(plan)} to ${plan.publishFolder}?`,
      ...(existing.releaseFolderDate === null
        ? []
        : [
            `${label(plan)} exists (from ${existing.releaseFolderDate}) and will be replaced.`,
          ]),
      ...copies.map((p) => `${p} will be replaced.`),
    ],
    buttons: ['Cancel', 'Publish', "Publish, don't ask again"],
    focus: 'Cancel',
  };
}

type Outcome =
  | {kind: 'book'; a: BookArtefact; r: Extract<BookResult, {ok: true}>}
  | {kind: 'cards'; a: CardsArtefact; r: Extract<CardsResult, {ok: true}>}
  | {
      kind: 'extra';
      a: Extract<Artefact, {part: 'extra'}>;
      pages: number | null;
      bytes: number;
    }
  | {kind: 'failed'; a: Artefact; reason: string}
  | {kind: 'not made'; a: Artefact; reason: string};

const PART = {book: 'Book', cards: 'Cards', extra: 'Extra'} as const;

const count = (n: number, one: string): string =>
  `${n} ${one}${n === 1 ? '' : 's'}`;

/** AC-8: under 1 MB in whole KB (1000 bytes), else MB with one decimal. */
export const sizeText = (bytes: number): string =>
  bytes < 1_000_000
    ? `${Math.round(bytes / 1000)} KB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** A table row; an empty cell is written `| |`. */
const row = (cells: string[]): string =>
  `|${cells.map((c) => (c === '' ? ' ' : ` ${c} `)).join('|')}|`;

/** What a failed or skipped artefact is called in the report. */
function title(a: Artefact): string {
  if (a.part === 'book') return `${a.entry} ${a.preset}`;
  if (a.part === 'cards') return `${a.entry} ${a.name}`;
  return `${a.entry} ${a.releaseName}`;
}

function rows(o: Outcome, vaultFolder: string): string[] {
  switch (o.kind) {
    case 'book': {
      const out = [
        row([
          o.a.releaseName,
          'Book',
          count(o.r.pages, 'page'),
          sizeText(o.r.bytes),
          count(o.r.warnings, 'warning'),
          o.r.warningsLink ?? '',
        ]),
      ];
      if (o.r.sheet !== null)
        out.push(
          row([
            o.a.sheetReleaseName,
            'Book',
            o.r.sheetPages === null ? '' : count(o.r.sheetPages, 'page'),
            o.r.sheetBytes === null ? '' : sizeText(o.r.sheetBytes),
            '',
            '',
          ]),
        );
      return out;
    }
    case 'cards':
      return [
        row([
          o.a.releaseName,
          'Cards',
          count(o.r.pages, 'page'),
          sizeText(o.r.bytes),
          count(o.r.warnings, 'warning'),
          o.r.warningsLink ?? '',
        ]),
      ];
    case 'extra':
      return [
        row([
          o.a.releaseName,
          'Extra',
          o.pages === null ? '' : count(o.pages, 'page'),
          sizeText(o.bytes),
          o.a.alreadyInVaultFolder ? `already in ${vaultFolder}/` : '',
          '',
        ]),
      ];
    case 'failed':
      return [
        row([title(o.a), PART[o.a.part], `failed: ${o.reason}`, '', '', '']),
      ];
    case 'not made':
      return [row([title(o.a), PART[o.a.part], o.reason, '', '', ''])];
  }
}

const made = (o: Outcome): boolean =>
  o.kind === 'book' || o.kind === 'cards' || o.kind === 'extra';

/**
 * US-006: runs `plan` after the refusals of step 1 and the question of step
 * 2. Order: reset this release, compile (only with books), wait for the index,
 * books, cards, extras, release files, vault copies, zip, report. A failure
 * is reported and the rest is still made; any failure or a cancel means no
 * zip; a cancel also means no vault copies.
 */
export async function runPublish(
  plan: Plan,
  input: {compileStart: string; existing: Existing},
  parts: Parts,
  disk: Disk,
  ui: RunUi,
): Promise<RunResult> {
  const build = `${plan.releaseFolder}/_build`;
  await disk.resetRelease(plan.releaseFolder, plan.zipPath);

  const outcomes: Outcome[] = [];
  let cancelled = false;
  const stop = (): boolean => (cancelled ||= ui.cancelled());

  let notePath: string | null = null;
  let skip = '';
  if (plan.artefacts.some((a) => a.part === 'book') && !stop()) {
    ui.progress(`Compile ${input.compileStart}`);
    const compiled = await parts.compile(input.compileStart);
    if (!compiled.ok) skip = `skipped: compile failed (${compiled.reason})`;
    else if (!(await parts.waitIndexed(compiled.notePath)))
      skip = 'skipped: compiled note not indexed in time';
    else notePath = compiled.notePath;
  }

  for (const a of plan.artefacts) {
    if (stop()) {
      outcomes.push({kind: 'not made', a, reason: 'not made: cancelled'});
      continue;
    }
    if (a.part === 'book') {
      if (notePath === null) {
        outcomes.push({kind: 'not made', a, reason: skip});
        continue;
      }
      ui.progress(`Book ${a.preset}`);
      const r = await parts.exportBook({
        notePath,
        preset: a.preset,
        buildDir: `${build}/book/${cleanName(a.preset)}`,
      });
      outcomes.push(
        r.ok ? {kind: 'book', a, r} : {kind: 'failed', a, reason: r.reason},
      );
    } else if (a.part === 'cards') {
      ui.progress(`Cards ${a.name}`);
      const r = await parts.makeCards({
        ...('deck' in a ? {deck: a.deck} : {folder: a.folder}),
        name: a.name,
        cardsPreset: a.cardsPreset,
        buildDir: `${build}/cards`,
      });
      outcomes.push(
        r.ok ? {kind: 'cards', a, r} : {kind: 'failed', a, reason: r.reason},
      );
    } else {
      ui.progress(`Extra ${a.releaseName}`);
      const s = await parts.statExtra(a.file);
      outcomes.push({kind: 'extra', a, pages: s.pages, bytes: s.bytes});
    }
  }

  ui.progress('Release files');
  const names: string[] = [];
  for (const o of outcomes) {
    if (o.kind === 'book') {
      await disk.toRelease({build: o.r.pdf}, o.a.releaseName);
      names.push(o.a.releaseName);
      if (o.r.sheet !== null) {
        await disk.toRelease({build: o.r.sheet}, o.a.sheetReleaseName);
        names.push(o.a.sheetReleaseName);
      }
    } else if (o.kind === 'cards') {
      await disk.toRelease({build: o.r.pdf}, o.a.releaseName);
      names.push(o.a.releaseName);
    } else if (o.kind === 'extra') {
      await disk.toRelease({vault: o.a.file}, o.a.releaseName);
      names.push(o.a.releaseName);
    }
  }

  if (!cancelled) {
    ui.progress('Vault copies');
    for (const o of outcomes) {
      if (o.kind === 'book' && o.a.vaultPath !== null) {
        await disk.toVault({build: o.r.pdf}, o.a.vaultPath);
        if (o.r.sheet !== null && o.a.sheetVaultPath !== null)
          await disk.toVault({build: o.r.sheet}, o.a.sheetVaultPath);
      } else if (o.kind === 'cards' && o.a.vaultPath !== null) {
        await disk.toVault({build: o.r.pdf}, o.a.vaultPath);
      } else if (
        o.kind === 'extra' &&
        o.a.vaultPath !== null &&
        !o.a.alreadyInVaultFolder
      ) {
        await disk.toVault({vault: o.a.file}, o.a.vaultPath);
      }
    }
  }

  const total = outcomes.length;
  const good = outcomes.filter(made).length;
  const failed = total - good;
  const complete = !cancelled && failed === 0;
  if (complete) {
    ui.progress('Zip');
    await disk.writeZip(plan.zipPath, [...names].sort(byName));
  }

  const warnings = outcomes.reduce(
    (sum, o) =>
      sum + (o.kind === 'book' || o.kind === 'cards' ? o.r.warnings : 0),
    0,
  );
  const first = cancelled
    ? `Incomplete: cancelled; ${good} of ${total} artefacts made`
    : complete
      ? `Complete: ${total} of ${total} artefacts`
      : `Incomplete: ${failed} of ${total} artefacts failed`;
  const copies = replacedCopies(plan, input.existing);
  const replaced = [
    ...(input.existing.releaseFolderDate === null
      ? []
      : [`${label(plan)} from ${input.existing.releaseFolderDate}`]),
    ...(copies.length === 0
      ? []
      : [
          copies.length === 1
            ? '1 vault copy'
            : `${copies.length} vault copies`,
        ]),
  ];
  const text = [
    first,
    ...(replaced.length === 0 ? [] : [`Replaced: ${replaced.join('; ')}`]),
    '',
    row(['File', 'Part', 'Pages', 'Size', 'Warnings', 'Warnings file']),
    '|---|---|---|---|---|---|',
    ...outcomes.flatMap((o) => rows(o, plan.vaultFolder)),
    '',
  ].join('\n');

  ui.progress('Report');
  await disk.writeReport(
    text,
    `${build}/publish report.md`,
    `${plan.vaultFolder}/${reportName(plan.title)}`,
  );

  const where = `Report in ${plan.vaultFolder}/.`;
  const notice = cancelled
    ? `⚠️ ${label(plan)} cancelled: ${good} of ${total} artefacts made, no zip. ${where}`
    : complete
      ? `✅ Published ${label(plan)}: ${count(names.length, 'file')}, ${count(warnings, 'warning')}. ${where}`
      : `⚠️ ${label(plan)} incomplete: ${failed} of ${total} artefacts failed, no zip. ${where}`;
  return {complete, files: names.length, warnings, zip: complete, notice};
}
