// RPG Publisher US-007 AC-2 (#9, #12): diagnostic lines for the developer
// console, written only while Settings → RPG Publisher → Advanced → Debug
// logging is on (off by default). The shell switches it; the parts log
// through `debugLog`, never through `console.log` directly.
let enabled = false;

/** Turns the debug lines on or off (the shell, from the setting). */
export function setDebugLogging(on: boolean): void {
  enabled = on;
}

/** Whether debug lines are written now. */
export function debugLogging(): boolean {
  return enabled;
}

/** Writes `[rpg-publisher] <text>` to the console while logging is on. */
export function debugLog(text: string): void {
  if (enabled) console.debug(`[rpg-publisher] ${text}`);
}
