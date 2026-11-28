import { describe, expect, it } from 'vitest';
import { parseTravisNodeVersions } from './travis.js';

describe('parseTravisNodeVersions', () => {
  it('reads a block list with quotes and comments', () => {
    const yaml = 'language: node_js\nnode_js:\n  - "0.10" # old\n  - 4\n  - \'6\'\nscript: npm test\n';
    expect(parseTravisNodeVersions(yaml)).toEqual(['0.10', '4', '6']);
  });
  it('reads a scalar and a flow list', () => {
    expect(parseTravisNodeVersions('node_js: "8"\n')).toEqual(['8']);
    expect(parseTravisNodeVersions('node_js: [6, "8", lts/*]\n')).toEqual(['6', '8', 'lts/*']);
  });
  it('ignores files without node_js and indented matrix entries', () => {
    expect(parseTravisNodeVersions('language: python\n')).toEqual([]);
    expect(parseTravisNodeVersions('matrix:\n  include:\n    node_js: 10\n')).toEqual([]);
  });
  it('handles Windows line endings', () => {
    expect(parseTravisNodeVersions('node_js:\r\n  - 10\r\n  - 12\r\n')).toEqual(['10', '12']);
  });
});
