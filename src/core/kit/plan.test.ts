import { describe, expect, it } from 'vitest';
import { planTasks } from './plan.js';
import { emptyAutopsy, everyKindAutopsy } from './test-autopsies.js';

describe('planTasks', () => {
  it('orders an every-kind autopsy by group, then within group', () => {
    const tasks = planTasks(everyKindAutopsy());
    expect(tasks.map((t) => [t.n, t.group, t.findingIds[0]])).toEqual([
      [1, 'baseline', undefined],
      [2, 'safety-net', 'no-tests:repo'],
      [3, 'runtime', 'runtime-eol:repo'],
      [4, 'replace', 'missing-dependency:gone-pkg'],
      [5, 'replace', 'deprecated-dependency:request'],
      [6, 'replace', 'deprecated-dependency:tslint'],
      [7, 'vulnerable', 'vulnerable-dependency:bad-dep'],
      [8, 'major', 'majors-behind:old-dep'],
      [9, 'major', 'majors-behind:dev-old'],
      [10, 'major', 'majors-behind:tslint'],
      [11, 'major', 'majors-behind:zeta'],
      [12, 'ci', 'dead-ci:repo'],
      [13, 'lockfile', 'no-lockfile:repo'],
    ]);
  });

  it('gives each task the requirement number of its kind, counting present kinds only', () => {
    const tasks = planTasks(everyKindAutopsy());
    expect(tasks.map((t) => t.requirement)).toEqual([1, 2, 3, 4, 5, 5, 6, 7, 7, 7, 7, 8, 9]);
  });

  it('uses the table replacement for known packages and quotes the message for the rest', () => {
    const tasks = planTasks(everyKindAutopsy());
    const request = tasks.find((t) => t.findingIds[0] === 'deprecated-dependency:request');
    expect(request?.body.join('\n')).toContain('Suggested replacement: native `fetch`');
    const tslint = tasks.find((t) => t.findingIds[0] === 'deprecated-dependency:tslint');
    expect(tslint?.body.join('\n')).toContain('Suggested replacement: `eslint` with `typescript-eslint`');
    const custom = planTasks(everyKindAutopsy(), { replacements: {} }).find((t) => t.findingIds[0] === 'deprecated-dependency:tslint');
    expect(custom?.body.join('\n')).toContain('npm deprecation message: "TSLint has been deprecated in favor of ESLint"');
    expect(custom?.body.join('\n')).toContain('record the choice and its reason');
  });

  it('says the package is gone for a missing dependency', () => {
    const missing = planTasks(everyKindAutopsy()).find((t) => t.group === 'replace');
    expect(missing?.body[0]).toContain('no longer exists in the npm registry');
  });

  it('tells Kiro to skip a major upgrade of a dependency that was replaced', () => {
    const tasks = planTasks(everyKindAutopsy());
    expect(tasks.find((t) => t.findingIds[0] === 'majors-behind:tslint')?.body.join('\n')).toContain('mark this task done without changes');
    expect(tasks.find((t) => t.findingIds[0] === 'majors-behind:zeta')?.body.join('\n')).not.toContain('mark this task done');
  });

  it('uses the target Node.js version from the options', () => {
    const runtime = planTasks(everyKindAutopsy(), { targetNode: 22 }).find((t) => t.group === 'runtime');
    expect(runtime?.body[0]).toContain('>=22');
    expect(planTasks(everyKindAutopsy())[2]?.body[0]).toContain('>=24');
  });

  it('plans the baseline task alone for an autopsy without findings', () => {
    const tasks = planTasks(emptyAutopsy());
    expect(tasks.map((t) => [t.n, t.group, t.title, t.findingIds, t.requirement])).toEqual([
      [1, 'baseline', 'Get the patient breathing: establish a green baseline', [], 1],
    ]);
  });

  it('puts the baseline rules in the baseline task', () => {
    const text = planTasks(everyKindAutopsy())[0]?.body.join('\n') ?? '';
    expect(text).toContain('on Node.js 24, a clean `npm install --no-audit --no-fund` succeeds');
    expect(text).toContain('the EXISTING test suite runs and passes');
    expect(text).toContain('gulp or grunt');
    expect(text).toContain('upgrade several development tools together');
    expect(text).toContain('Do not delete, skip or weaken any test');
    expect(text).toContain('unless a Node.js API that was removed forces it');
    expect(text).toContain('only confirm that and record the test count');
    expect(text).toContain('a clean install is all that is required here');
    expect(planTasks(emptyAutopsy())[0]?.body.join('\n')).not.toContain('a clean install is all that is required here');
  });

  it('tells the runtime task to only confirm when the baseline already moved to the target Node.js', () => {
    const runtime = planTasks(everyKindAutopsy()).find((t) => t.group === 'runtime');
    expect(runtime?.body.join('\n')).toContain('only confirm `engines.node`, `.nvmrc` and the CI configuration');
  });
});
