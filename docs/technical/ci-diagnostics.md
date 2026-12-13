# CI diagnostics (#52)

The [Diagnostics workflow](../../.github/workflows/diagnostics.yml) runs on
pull requests and by manual dispatch. The release workflow has its own gate.

Each coverage job runs the component's existing suites with Vitest V8
coverage and measures that component's TypeScript source directory, including
untested source files. The job log includes the coverage table. Download
`coverage-shell`, `coverage-book`, `coverage-compile` or `coverage-cards`
for the HTML report and `coverage-summary.json`. Coverage has no minimum
threshold.

The Compile job runs separately on GitHub-hosted Ubuntu 24.04. It creates a
synthetic index of 120 notes, each with ten paragraphs linking to the next
note. It times constructing a fresh in-memory compiler and compiling the
index. Fixture generation, output checks, filesystem writes, external map
rendering and coverage instrumentation are outside the timed interval.

The `compile-baseline` artifact records all 11 measured samples after three
warmups, their median and range, the workload ID, and the runner's image,
CPU, operating system, Node version and commit. Timing has no pass/fail
threshold. Run locally with `node build/compile-baseline.mjs` after
`npm ci`.

Use the first three successful hosted runs of the same commit to record a
reference median and range of run medians. Use runs with the same workload
ID, OS, CPU architecture and Node version when comparing results, and check
the image version and CPU model for changes. The within-run range describes
variation among samples on one machine. The range of run medians describes
variation between hosted runs.
