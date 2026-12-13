/** US-8.4 | AC-6: begin and end markers that delimit assembled note regions. */
export const PROVENANCE_SENTINEL = /<!-- __v([se])__:(.*?) -->/g;

/** US-8.4 | AC-5: the location markers of `markLinks`. */
export const LINE_MARKER = /<!-- __vl__:\d+:.*? -->/g;
