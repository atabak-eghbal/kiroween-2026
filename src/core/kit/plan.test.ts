import { describe, expect, it } from 'vitest';
import { planTasks } from './plan.js';
import { emptyAutopsy, everyKindAutopsy } from './test-autopsies.js';

describe('planTasks', () => {
  it('orders an every-kind autopsy by group, then within group', () => {
    const tasks = planTasks(everyKindAutopsy());
    expect(tasks.map((t) => [t.n, t.group, t.findingIds[0]])).toEqual([
      [1, 'safety-net', 'no-tests:repo'],
      [2, 'runtime', 'runtime-eol:repo'],
      [3, 'replace', 'missing-dependency:gone-pkg'],
      [4, 'replace', 'deprecated-dependency:request'],
      [5, 'replace', 'deprecated-dependency:tslint'],
      [6, 'vulnerable', 'vulnerable-dependency:bad-dep'],
      [7, 'major', 'majors-behind:old-dep'],
      [8, 'major', 'majors-behind:dev-old'],
      [9, 'major', 'majors-behind:tslint'],
      [10, 'major', 'majors-behind:zeta'],
      [11, 'ci', 'dead-ci:repo'],
      [12, 'lockfile', 'no-lockfile:repo'],
    ]);
  });

  it('gives each task the requirement number of its kind, counting present kinds only', () => {
    const tasks = planTasks(everyKindAutopsy());
    expect(tasks.map((t) => t.requirement)).toEqual([1, 2, 3, 4, 4, 5, 6, 6, 6, 6, 7, 8]);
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
    expect(planTasks(everyKindAutopsy())[1]?.body[0]).toContain('>=24');
  });

  it('plans nothing for an autopsy without findings', () => {
    expect(planTasks(emptyAutopsy())).toEqual([]);
  });
});
