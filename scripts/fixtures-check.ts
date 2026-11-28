// Usage: npm run fixtures:check [-- --update]
// Runs `diagnose` on every snapshot in fixtures/evidence/ and compares it with fixtures/expected/. `--update`
// rewrites the expectations; do that deliberately and say why in the commit message.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';
import { AutopsySchema } from '../src/core/types.js';
import { EVIDENCE_DIR, EXPECTED_DIR, expectedAutopsy, readEvidence, toJson } from './fixture-files.js';

const update = process.argv.includes('--update');
const files = existsSync(EVIDENCE_DIR) ? readdirSync(EVIDENCE_DIR).filter((f) => f.endsWith('.json')).sort() : [];
let failures = 0;

if (files.length === 0) {
  console.error('fixtures:check: no snapshots in fixtures/evidence/.');
  failures++;
}
if (update) mkdirSync(EXPECTED_DIR, { recursive: true });

for (const file of files) {
  const actual = expectedAutopsy(readEvidence(join(EVIDENCE_DIR, file)));
  AutopsySchema.parse(actual);
  const expectedPath = join(EXPECTED_DIR, file);
  if (update) {
    writeFileSync(expectedPath, toJson(actual));
    console.log(`updated ${file}`);
    continue;
  }
  if (!existsSync(expectedPath)) {
    console.error(`MISSING expected autopsy for ${file}`);
    failures++;
  } else if (!isDeepStrictEqual(JSON.parse(readFileSync(expectedPath, 'utf8')), JSON.parse(JSON.stringify(actual)))) {
    console.error(`CHANGED ${file}: diagnose output differs from fixtures/expected/${file}`);
    failures++;
  } else {
    console.log(`ok ${file} (score ${actual.score}, ${actual.verdict})`);
  }
}
process.exitCode = failures === 0 ? 0 : 1;
