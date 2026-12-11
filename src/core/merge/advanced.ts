// US-007 AC-2 (#12): the Advanced settings, stored under their own key
// `advanced` in the one data.json. Debug logging is on only when the file
// says `true`; anything else (no key, an imported file, a wrong type) is off.
export interface AdvancedSettings {
  debugLogging: boolean;
}

/** The Advanced settings read from their key's raw value. */
export function readAdvanced(raw: unknown): AdvancedSettings {
  const value =
    typeof raw === 'object' && raw !== null
      ? (raw as {debugLogging?: unknown}).debugLogging
      : undefined;
  return {debugLogging: value === true};
}
