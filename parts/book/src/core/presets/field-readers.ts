import {HEX_COLOUR} from '../values';

export interface Problem {
  path: string;
  message: string;
}

export type Group = Record<string, unknown>;

export function isGroup(value: unknown): value is Group {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function read(group: Group, key: string): unknown {
  const value = Object.hasOwn(group, key) ? group[key] : undefined;
  return value === null ? undefined : value;
}

/** US-010 AC-1: a family name or folder: text with something in it. */
export function readText(
  group: Group,
  key: string,
  path: string,
  message: string,
  problems: Problem[],
): string | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  problems.push({path, message});
  return undefined;
}

/**
 * US-016 | AC-7: A number in pt inside `[min, max]`; `minOpen` makes the lower
 * bound exclusive. Anything else (text, a flag, NaN) is a problem with
 * `message` at `path`. Returns undefined when unset or refused.
 */
export function readPt(
  group: Group,
  key: string,
  bounds: {min: number; max: number; minOpen?: boolean},
  path: string,
  message: string,
  problems: Problem[],
): number | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    (bounds.minOpen === true ? value > bounds.min : value >= bounds.min) &&
    value <= bounds.max
  ) {
    return value;
  }
  problems.push({path, message});
  return undefined;
}

/**
 * US-016 | AC-7: A colour `#rrggbb` (either case, the `highlightColor` check),
 * or also `none` when `orNone` is set. Returns undefined when unset or refused.
 */
export function readColour(
  group: Group,
  key: string,
  orNone: boolean,
  path: string,
  problems: Problem[],
): string | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (
    typeof value === 'string' &&
    (HEX_COLOUR.test(value) || (orNone && value === 'none'))
  ) {
    return value;
  }
  problems.push({
    path,
    message: `${path} must be a colour "#rrggbb"${orNone ? ' or "none"' : ''}`,
  });
  return undefined;
}

/**
 * US-016 | AC-7: A nested group of a style (`border`, `title`, `font`), or
 * undefined with the problem `<path> must be a group of settings`.
 */
export function readSubgroup(
  group: Group,
  key: string,
  path: string,
  problems: Problem[],
): Group | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (isGroup(value)) return value;
  problems.push({path, message: `${path} must be a group of settings`});
  return undefined;
}

/** US-030 AC-8: a key of the block: text with something in it. */
export const isKey = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';
