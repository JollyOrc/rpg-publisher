// US-004 AC-1, US-003 AC-5: the texts at the top of the one settings tab —
// the import record under "About" and the debug info (copied, never sent).

const PART_LABELS = [
  ['compile', 'Compile'],
  ['book', 'Book'],
  ['cards', 'Cards'],
] as const;

/**
 * US-003 | AC-5: the import record as one line, e.g. `Settings imported on
 * 2026-12-11: Compile from obsidian-vault-compiler 0.30.0; Book: none;
 * Cards: failed: not valid JSON.` A missing or broken record says so.
 */
export function importRecordText(record: unknown): string {
  if (typeof record !== 'object' || record === null) return 'No import record.';
  const r = record as Record<string, unknown>;
  const date = typeof r.date === 'string' ? r.date : 'an unknown date';
  const parts = PART_LABELS.map(([key, label]) => {
    const raw = r[key];
    const value = typeof raw === 'string' ? raw : 'unknown';
    if (value === 'none') return `${label}: none`;
    if (value.startsWith('failed')) return `${label}: ${value}`;
    return `${label} from ${value}`;
  });
  return `Settings imported on ${date}: ${parts.join('; ')}.`;
}

export interface DebugFacts {
  version: string;
  obsidian: string;
  plugins: readonly {id: string; version: string}[];
  data: unknown;
}

/** US-004 | AC-1: the debug info: versions, enabled plugins, the data.json. */
export function debugInfoText(facts: DebugFacts): string {
  const plugins = [...facts.plugins]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => `- ${p.id} ${p.version}`);
  return [
    `RPG Publisher ${facts.version}`,
    `Obsidian ${facts.obsidian}`,
    '',
    'Enabled plugins:',
    ...(plugins.length === 0 ? ['- none'] : plugins),
    '',
    'data.json:',
    '```json',
    JSON.stringify(facts.data, null, 2),
    '```',
  ].join('\n');
}
