// US-005 AC-3, US-006 AC-4, AC-8, AC-11: the decisions of the publish
// wiring (#6) that are not I/O — when a publish may start, which notes are
// game notes in the menus, how a date and a warnings link are written. The
// Obsidian side (`src/plugin/publish/`) only does I/O (SCAR-031).
import type {Platform} from './paths';

/** What runs now, as the parts report it. */
export interface Activity {
  publishing: boolean;
  bookExporting: boolean;
  cardsRunning: boolean;
}

/**
 * US-006 | AC-11: why a publish may not start now, or null. One publish at a
 * time, and not while a book export or a card run is running.
 */
export function busyReason(now: Activity): string | null {
  if (now.publishing) return 'A publish is already running.';
  if (now.bookExporting)
    return 'A book export is running; publish when it has finished.';
  if (now.cardsRunning)
    return 'A card run is running; publish when it has finished.';
  return null;
}

/**
 * US-005 | AC-3: true when Obsidian's frontmatter of a note marks it as a
 * game note. Only the menus and the chooser use it (they are built at once,
 * from the index); the run itself reads the file's text (AC-1).
 */
export function isGameFrontmatter(frontmatter: unknown): boolean {
  return (
    typeof frontmatter === 'object' &&
    frontmatter !== null &&
    (frontmatter as Record<string, unknown>)['rpg-publisher'] === 'game'
  );
}

/** US-005 | AC-3: the chooser's list — game notes by path, in name order. */
export function gameNoteChoices(
  notes: readonly {path: string; frontmatter: unknown}[],
): string[] {
  return notes
    .filter((n) => isGameFrontmatter(n.frontmatter))
    .map((n) => n.path)
    .sort((a, b) => a.localeCompare(b));
}

/** A moment in local time, as its parts (the caller reads the clock). */
export interface LocalTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** US-006 | AC-4: `2026-12-10 14:02`, the date of an existing release. */
export const dateText = (t: LocalTime): string =>
  `${t.year}-${two(t.month)}-${two(t.day)} ${two(t.hour)}:${two(t.minute)}`;

/**
 * US-006 | AC-8: the report's link to a part's warnings file in the build
 * folder (outside the vault): a `file://` URL, each path segment encoded, so
 * spaces and `#` keep the link whole. Windows paths get their drive letter
 * and `/` separators.
 */
export function warningsLink(absolutePath: string, platform: Platform): string {
  const slashed =
    platform === 'win32' ? absolutePath.replace(/\\/g, '/') : absolutePath;
  const rooted = slashed.startsWith('/') ? slashed : `/${slashed}`;
  const encoded = rooted
    .split('/')
    .map((segment, i) =>
      platform === 'win32' && i === 1 && /^[A-Za-z]:$/.test(segment)
        ? segment
        : encodeURIComponent(segment),
    )
    .join('/');
  return `[warnings](file://${encoded})`;
}

/** A line of the progress tab's list (Book's warning row: code, text, no line). */
export interface ProgressRow {
  code: string;
  message: string;
  line: 0;
}

/**
 * US-006 | AC-11: what the progress tab shows — the title, the current
 * step as heading (`Done` after the end), and one row per step so far.
 */
export function progressView(
  label: string,
  lines: readonly string[],
  running: boolean,
): {title: string; heading: string; rows: ProgressRow[]} {
  return {
    title: `Publishing ${label}`,
    heading: running ? (lines[lines.length - 1] ?? 'Starting') : 'Done',
    rows: lines.map((message, i) => ({code: `${i + 1}.`, message, line: 0})),
  };
}
