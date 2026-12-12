// RPG Publisher US-010 AC-2: the one canvas helper builds its canvas with
// Obsidian's global `createEl('canvas')` (the guideline rule's form), not with
// `document.createElement`. The stand-in is built like Obsidian's global helper
// (obsidian.d.ts: a new element of the tag, appended to nothing). Size, context
// options and `release()` are as before (US-012 AC-7, AC-12). Red on 9337a97:
// Node has no `document`, and the old code asks it for the canvas.
// Source of truth: docs/user-stories/US-010-popout-ready-views.md (repo root).
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {makePageCanvas, makeScratchCanvas} from '../../src/plugin/preview/canvas';

interface Made {
  tag: string;
  width: number;
  height: number;
  removed: number;
  contextArgs: unknown[];
  classes: string[];
  props: Record<string, string>;
}

let made: Made[];

beforeEach(() => {
  made = [];
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.stubGlobal('createEl', (tag: string) => {
    const record: Made = {
      tag,
      width: 0,
      height: 0,
      removed: 0,
      contextArgs: [],
      classes: [],
      props: {},
    };
    made.push(record);
    return {
      get width() {
        return record.width;
      },
      set width(v: number) {
        record.width = v;
      },
      get height() {
        return record.height;
      },
      set height(v: number) {
        record.height = v;
      },
      getContext: (...args: unknown[]) => {
        record.contextArgs = args;
        return {getImageData: () => ({data: new Uint8ClampedArray(4)})};
      },
      addClass: (c: string) => void record.classes.push(c),
      setCssProps: (p: Record<string, string>) => Object.assign(record.props, p),
      remove: () => void record.removed++,
    };
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RPG Publisher US-010 AC-2: the canvas comes from createEl', () => {
  it('US-010 AC-2: a page canvas is one createEl("canvas") of the page size, with the same context options and CSS size', () => {
    const page = makePageCanvas(100, 200, 2);
    expect(made.map((m) => m.tag)).toEqual(['canvas']);
    expect([made[0]?.width, made[0]?.height]).toEqual([200, 400]);
    expect(made[0]?.contextArgs).toEqual(['2d', {willReadFrequently: true}]);
    expect(made[0]?.classes).toEqual(['o2t-preview-canvas']);
    expect(made[0]?.props).toEqual({'--rpg-publisher-page-ratio': '100 / 200'});
    expect(page.pixelPerPt).toBe(2);
  });

  it('US-010 AC-2: the scratch canvas is one createEl("canvas"), and release() empties and removes it', () => {
    const scratch = makeScratchCanvas(30, 40);
    expect(made.map((m) => [m.tag, m.width, m.height])).toEqual([
      ['canvas', 30, 40],
    ]);
    scratch.release();
    expect([made[0]?.width, made[0]?.height, made[0]?.removed]).toEqual([0, 0, 1]);
  });
});
