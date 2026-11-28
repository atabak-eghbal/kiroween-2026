// Usage: npm run record -- owner/repo [--http]
// Writes fixtures/evidence/<owner>__<repo>.json (every fetched fact plus the fetch time) and the expected autopsy in
// fixtures/expected/ and its revival kit in fixtures/kits/. With --http it also stores the raw HTTP exchanges in fixtures/http/ for the fetcher tests.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseRepoRef } from '../src/core/repo-ref.js';
import { collect } from '../src/sources/collect.js';
import { recordingFetch } from '../src/sources/http-fixture.js';
import type { HttpFixture, RecordedExchange } from '../src/sources/http-fixture.js';
import { EVIDENCE_DIR, EXPECTED_DIR, HTTP_DIR, expectedAutopsy, expectedKit, fixtureName, toJson, writeKitDir } from './fixture-files.js';

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const withHttp = args.includes('--http');
  const input = args.find((a) => !a.startsWith('--'));
  const ref = parseRepoRef(input ?? '');
  if (!ref.ok) {
    console.error(`Usage: npm run record -- owner/repo [--http]\n${ref.error}`);
    return 1;
  }

  const exchanges: RecordedExchange[] = [];
  const token = process.env.GITHUB_TOKEN;
  const options = { fetch: recordingFetch(fetch, exchanges), now: new Date(), ...(token ? { token } : {}) };
  const result = await collect(ref.value, options);
  if (!result.ok) {
    // An error response is worth recording too: the fetcher tests replay it (404, no package.json, ...).
    if (withHttp) {
      mkdirSync(HTTP_DIR, { recursive: true });
      const path = join(HTTP_DIR, `${fixtureName(ref.value.owner, ref.value.repo)}.json`);
      writeFileSync(path, toJson({ recordedAt: options.now.toISOString(), exchanges } satisfies HttpFixture));
      console.error(`Recorded the failing HTTP exchanges in ${path}`);
    }
    console.error(`Could not record ${input}: ${result.error.message}`);
    return 1;
  }

  const evidence = result.value;
  const name = fixtureName(evidence.repo.owner, evidence.repo.name);
  const files: [string, string][] = [
    [join(EVIDENCE_DIR, `${name}.json`), toJson(evidence)],
    [join(EXPECTED_DIR, `${name}.json`), toJson(expectedAutopsy(evidence))],
  ];
  if (withHttp) {
    const fixture: HttpFixture = { recordedAt: evidence.fetchedAt, exchanges };
    files.push([join(HTTP_DIR, `${name}.json`), toJson(fixture)]);
  }

  // Last line of defense: a recording must never contain the token.
  if (token && files.some(([, text]) => text.includes(token))) {
    console.error('Refusing to write: the recording contains the GitHub token.');
    return 1;
  }
  for (const dir of [EVIDENCE_DIR, EXPECTED_DIR, ...(withHttp ? [HTTP_DIR] : [])]) mkdirSync(dir, { recursive: true });
  for (const [path, text] of files) writeFileSync(path, text);
  writeKitDir(name, expectedKit(evidence));
  const autopsy = expectedAutopsy(evidence);
  console.log(`Recorded ${name}: score ${autopsy.score} (${autopsy.verdict}), ${autopsy.findings.length} findings`);
  return 0;
}

process.exitCode = await main();
