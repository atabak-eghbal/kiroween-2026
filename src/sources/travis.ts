/**
 * Extracts `node_js` from a `.travis.yml` with a tiny YAML subset parser: a scalar, a flow list (`[8, 10]`) or a block
 * list under a top-level `node_js:` key. Anything else is ignored (design, Sources).
 */
function unquote(value: string): string {
  const v = value.trim();
  const m = /^(['"])(.*)\1$/.exec(v);
  return m?.[2] ?? v;
}

function stripComment(line: string): string {
  // A `#` starts a comment only at line start or after whitespace, and outside quotes.
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1] ?? ''))) return line.slice(0, i);
  }
  return line;
}

export function parseTravisNodeVersions(yaml: string): string[] {
  const lines = yaml.split(/\r?\n/).map(stripComment);
  for (let i = 0; i < lines.length; i++) {
    const m = /^node_js\s*:\s*(.*)$/.exec(lines[i] ?? '');
    if (m === null) continue;
    const rest = (m[1] ?? '').trim();
    if (rest.startsWith('[')) {
      const inner = rest.replace(/^\[/, '').replace(/\].*$/, '');
      return inner.split(',').map(unquote).filter((v) => v !== '');
    }
    if (rest !== '') return [unquote(rest)];
    const out: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j] ?? '';
      if (line.trim() === '') continue;
      const item = /^\s*-\s*(.*)$/.exec(line);
      if (item === null) break;
      const v = unquote(item[1] ?? '');
      if (v !== '') out.push(v);
    }
    return out;
  }
  return [];
}
