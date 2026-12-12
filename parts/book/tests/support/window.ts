// RPG Publisher US-010 AC-4: Book's plugin code calls its timers on `window`
// (`window.setTimeout`, `window.requestAnimationFrame`), as Obsidian's guideline
// rule asks; Node has no `window`. This setup (vitest `setupFiles`) makes
// `window` the global object, so `vi.useFakeTimers()` and the global
// `requestAnimationFrame` stubs reach `window.*` unchanged. A test that must
// tell `window.x()` from a bare `x()` swaps in its own `window` object.
// Measured 2026-12-12: typst.ts reads `window` only to hang its modules on it,
// and wasm-bindgen's global lookup gets the same global object either way;
// Book's whole suite is green with this setup on the code of 9337a97.
const g = globalThis as {window?: unknown};
g.window ??= globalThis;
