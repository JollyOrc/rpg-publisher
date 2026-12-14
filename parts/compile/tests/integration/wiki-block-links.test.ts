// US-015 | #42: resolving block links in the assembled Markdown.
import assert from 'node:assert/strict';
import {describe, it} from 'vitest';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';

for (const normaliseHeadings of [false, true]) {
  describe(`wiki block links with normaliseHeadings: ${normaliseHeadings}`, () => {
    it('uses the first compiled block for local and cross-note links and preserves aliases', () => {
      for (const [first, second, heading] of [
        ['Harbour', 'Lighthouse', 'Quayside'],
        ['Lighthouse', 'Harbour', 'Beacon'],
      ]) {
        const files = {
          'Book.md': `# Book\n\n![[${first}]]\n\n![[${second}]]`,
          'Harbour.md': [
            '# Harbour',
            '',
            'See [[#^shared]], [[Lighthouse#^shared]], [[Lighthouse#^shared|the lantern]], and [existing](#^shared).',
            '',
            '## **Quayside**',
            '',
            'Harbour landing ^shared',
          ].join('\n'),
          'Lighthouse.md':
            '# Lighthouse\n\n## *Beacon*\n\nLighthouse landing ^shared',
        };
        const {content, warningDetails} = new InMemoryVaultCompiler(files, {
          normaliseHeadings,
        }).compile('Book.md');
        assert.ok(
          content.includes(
            `See [${heading}](#^shared), [${heading}](#^shared), [the lantern](#^shared), and [existing](#^shared).`,
          ),
          content,
        );
        assert.deepEqual(
          [
            ...content.matchAll(/^(Harbour|Lighthouse) landing \^shared$/gm),
          ].map((match) => match[1]),
          [first, second],
        );
        assert.deepEqual(warningDetails, []);
      }
    });

    it('warns for omitted, fenced and wrong-note block IDs at the original link lines', () => {
      const files = {
        'Book.md':
          '# Book\n\n![[Guide#Included]]\n\n![[References]]\n\nOther block ^elsewhere',
        'Guide.md': [
          '# Guide',
          '',
          '## Included',
          '',
          'Retained text ^real',
          '',
          '```md ^fence-option',
          'Looks like a block ^fake',
          '```',
          '',
          '## Omitted',
          '',
          'Omitted text ^omitted',
        ].join('\n'),
        'References.md': [
          '# References',
          '',
          'Valid [[Guide#^real]].',
          '',
          'Outside section [[Guide#^omitted]].',
          'Fenced [[Guide#^fake]] and [[Guide#^fence-option]].',
          'Wrong note [[Guide#^elsewhere]].',
          'Missing local [[#^absent]].',
          'Missing note [[Nowhere#^real]].',
          '',
          'Literal `[[Guide#^real]]`.',
        ].join('\n'),
      };
      const {content, warningDetails, stats} = new InMemoryVaultCompiler(
        files,
        {
          normaliseHeadings,
        },
      ).compile('Book.md');
      assert.ok(content.includes('Valid [Included](#^real).'), content);
      assert.ok(content.includes('Literal `[[Guide#^real]]`.'), content);
      for (const label of [
        'Outside section',
        'Wrong note',
        'Missing local',
        'Missing note',
      ]) {
        assert.ok(
          content.includes(`${label} <!-- Warning: Missing block anchor -->.`),
          content,
        );
      }
      assert.ok(
        content.includes(
          'Fenced <!-- Warning: Missing block anchor --> and <!-- Warning: Missing block anchor -->.',
        ),
        content,
      );
      assert.deepEqual(
        warningDetails,
        [
          ['Guide#^omitted', 5],
          ['Guide#^fake', 6],
          ['Guide#^fence-option', 6],
          ['Guide#^elsewhere', 7],
          ['#^absent', 8],
          ['Nowhere#^real', 9],
        ].map(([link, line]) => ({
          message: 'Missing block anchor',
          link,
          file: 'References.md',
          line,
        })),
      );
      assert.equal(stats.missingReferences, 6);
    });
  });
}

it('uses the filename for a block before the first heading and finds a standalone ID', () => {
  const {content, warningDetails} = new InMemoryVaultCompiler({
    'Field Notes.md': [
      'First landing ^arrival-1',
      '',
      'See [[#^arrival-1]].',
      '',
      '## **Signals**',
      '',
      '> The lamps are lit.',
      '',
      '^lamps',
      '',
      'See [[#^lamps]].',
    ].join('\n'),
  }).compile('Field Notes.md');
  assert.ok(content.includes('See [Field Notes](#^arrival-1).'), content);
  assert.ok(content.includes('See [Signals](#^lamps).'), content);
  assert.deepEqual(warningDetails, []);
});
