// US-005 AC-1 (RPG Publisher #98): the fallback lookup of a game note's link
// among the vault's files, for a name stored in another Unicode form (NFC/NFD).
// Pure: the shell hands over the vault's paths (SCAR-031). Obsidian's own
// lookup answers first; this runs only when it found nothing, as Compile's
// resolver does (#95, Compile US-3.1 "Unicode forms").
import {nameFold} from '../merge/name-key';

/** The last segment of a vault path. */
const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/**
 * US-005 | AC-1: the vault path of the file that `link` names, or null. `link`
 * is a link target or a path (no `[[ ]]`, alias or heading), with or without
 * `.md`. The exact spelling wins; failing that, the name is compared in
 * Unicode NFC and without case. A bare name (no `/`) matches the file name in
 * any folder, a name with a folder matches the whole path. Among several
 * files the smallest path wins, as for two files of one name (Compile US-3.1).
 * Answers the path as the vault stores it, never the spelling written.
 * Assumes `paths` are vault paths with `/`. Never fails.
 */
export function findByName(
  link: string,
  paths: readonly string[],
): string | null {
  const wanted = link.trim().replace(/^\/+/, '');
  if (wanted === '') return null;
  const names = [wanted, `${wanted}.md`];
  const bare = !wanted.includes('/');
  const pick = (matches: (candidate: string) => boolean): string | null => {
    const found = paths.filter(
      (path) => matches(path) || (bare && matches(baseOf(path))),
    );
    return found.length === 0 ? null : ([...found].sort()[0] as string);
  };
  const exact = pick((candidate) => names.includes(candidate));
  if (exact !== null) return exact;
  const folded = names.map(nameFold);
  return pick((candidate) => folded.includes(nameFold(candidate)));
}
