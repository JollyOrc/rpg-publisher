import {describe, expect, it} from 'vitest';
import {strandedHeadingPair} from '../../src/core/emit/blocks';
import {
  strandedHeadingProbe,
  withoutStrandedHeadingProbe,
} from '../../src/core/emit/stranded-heading';

describe('US-022 AC-12 repair planning', () => {
  const heading = {line: 7, text: 'Cove', label: 'h-cove'};

  it('plans the first paragraph line for an adjacent pair', () => {
    expect(strandedHeadingPair(heading, 'paragraph', 1, 23)).toEqual({
      stranded: {line: 7, title: 'Cove', label: 'h-cove', paragraph: 23},
    });
  });

  it('stops at a page break emitted before the paragraph', () => {
    const piece = [
      '#metadata(none) <o2t-break-before>',
      '#pagebreak(weak: true)',
      '#metadata(none) <o2t-break-after>',
      'Text.#footnote[Note one.]',
    ];
    expect(strandedHeadingPair(heading, 'paragraph', piece.length, 23)).toEqual(
      {},
    );
  });
});

it('preserves marker-looking text when stripping the compiler probes', () => {
  const fauxMarker = '#metadata(none)<o2t-stranded-start-0-0>';
  const lines = [
    '=== Cove <h-cove>',
    'Paragraph.#footnote[Note.]',
    '```typst',
    fauxMarker,
    '```',
  ];
  const original = lines.join('\n') + '\n';
  const probe = strandedHeadingProbe(lines, [
    {
      first: 1,
      last: 2,
      firstNote: 0,
      marks: [2],
      stranded: {line: 1, title: 'Cove', label: 'h-cove', paragraph: 2},
    },
  ]);
  expect(lines[1]).toContain('o2t-stranded-start-1-0');
  expect(withoutStrandedHeadingProbe(lines.join('\n') + '\n' + probe)).toBe(
    original,
  );
});
