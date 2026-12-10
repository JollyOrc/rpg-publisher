// US-053 AC-18: the `o2t-keep` and `o2t-break` blocks (written by Vault
// Compiler US-9.8, US-9.9 into compiled notes) in Obsidian's reading view: a
// small muted line instead of a raw code block, so the compiled note reads
// as the book reads. The blocks are read for the export only by
// core/markers (SCAR-039); this module only labels them.
import {BREAK_BLOCK_LANG, KEEP_BLOCK_LANG} from '../core/markers';
import {STRINGS} from './strings';

/** US-053 AC-18: the text of the line for a block of language `lang`. */
export function markerBlockLine(lang: string, source: string): string {
  if (lang === KEEP_BLOCK_LANG) return STRINGS.markerBlocks.keep;
  return STRINGS.markerBlocks.breakBefore(source.trim().toLowerCase());
}

/** US-053 AC-18: the processor for one language: one muted line in `el`. */
export function markerBlockProcessor(
  lang: typeof KEEP_BLOCK_LANG | typeof BREAK_BLOCK_LANG,
): (source: string, el: HTMLElement) => void {
  return (source, el) => {
    el.createDiv({
      cls: 'o2t-marker-block',
      text: markerBlockLine(lang, source),
    });
  };
}
