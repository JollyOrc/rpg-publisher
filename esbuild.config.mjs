// Bundles src/plugin/main.ts into main.js (see build/build-plugin.mjs).
import {buildPlugin} from './build/build-plugin.mjs';

const {report, size} = await buildPlugin({outfile: 'main.js'});
console.log(`Bundled packages (${report.length}):`);
for (const p of report) console.log(`  ${p.name} ${p.version} ${p.licence}`);
console.log(`main.js: ${(size / 1024 / 1024).toFixed(1)} MB (${size} bytes)`);
