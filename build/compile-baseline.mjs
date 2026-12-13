import assert from 'node:assert/strict';
import {availableParallelism, cpus, release} from 'node:os';
import {arch, env, platform, version} from 'node:process';
import {performance} from 'node:perf_hooks';
import {InMemoryVaultCompiler} from '../parts/compile/plugin/src/compiler.ts';

// #52: workload changes require a new identifier before comparing timings.
const workload = 'lantern-coast-v1';
const chapters = 120;
const paragraphs = 10;
const warmups = 3;
const trials = 11;
const names = Array.from({length: chapters}, (_, i) => 'District ' + (i + 1));

const files = {
  'Index.md': names.map((name) => '- ![[' + name + '.md]]').join('\n'),
};
for (const [i, name] of names.entries()) {
  const next = names[(i + 1) % chapters];
  const body = Array.from(
    {length: paragraphs},
    (_, j) =>
      'Survey marker ' +
      (i + 1) +
      '.' +
      (j + 1) +
      '. Follow the stone path to [[' +
      next +
      '|the next district]] before dusk.',
  );
  files[name + '.md'] = '# ' + name + '\n\n' + body.join('\n\n') + '\n';
}

const samplesMs = [];
for (let run = 0; run < warmups + trials; run++) {
  const start = performance.now();
  const result = new InMemoryVaultCompiler(files).compile('Index.md');
  const elapsed = performance.now() - start;

  assert.equal(result.stats.filesProcessed, chapters + 1);
  assert.deepEqual(result.warnings, []);
  assert.equal(
    [...result.content.matchAll(/Survey marker \d+\.\d+\./g)].length,
    chapters * paragraphs,
  );
  assert.equal(
    [...result.content.matchAll(/\[the next district\]\(#[^)]+\)/g)].length,
    chapters * paragraphs,
  );
  if (run >= warmups) samplesMs.push(Number(elapsed.toFixed(2)));
}

const ordered = samplesMs.toSorted((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      workload,
      chapters,
      paragraphsPerChapter: paragraphs,
      warmups,
      runner: {
        platform,
        arch,
        kernel: release(),
        image: env.ImageOS,
        imageVersion: env.ImageVersion,
        cpu: cpus()[0]?.model,
        parallelism: availableParallelism(),
        node: version,
        commit: env.GITHUB_SHA,
      },
      samplesMs,
      minMs: ordered[0],
      medianMs: ordered[Math.floor(ordered.length / 2)],
      maxMs: ordered.at(-1),
    },
    null,
    2,
  ),
);
