import { describe, expect, it } from 'vitest';
import packageJson from '../../../package.json?raw';
import { BODY_MAX, REVIVED_COMMIT, TITLE_MAX, cap, renderDemo } from './demo.js';

describe('renderDemo', () => {
  it('renders a known layout through the revived extend and content helpers', () => {
    const html = renderDemo({ title: 'Hello', body: 'It lives.' });
    expect(html).toContain('<title>Hello</title>');
    expect(html).toContain('<header><h1>Hello</h1></header>');
    expect(html).toContain('<main>It lives.</main>');
    expect(html.startsWith('<!doctype html>')).toBe(true);
  });

  it('uses the layout defaults for empty content', () => {
    const html = renderDemo({ title: '', body: '' });
    expect(html).toContain('<h1></h1>');
  });

  it('escapes markup typed by the user', () => {
    const html = renderDemo({ title: '<script>alert(1)</script>', body: '<img src=x onerror=alert(1)> & "q"' });
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&amp; &quot;q&quot;');
  });

  it('cuts input at the caps', () => {
    const html = renderDemo({ title: 'a'.repeat(TITLE_MAX + 20), body: 'b'.repeat(BODY_MAX + 20) });
    expect(html).toContain(`<h1>${'a'.repeat(TITLE_MAX)}</h1>`);
    expect(html).not.toContain('a'.repeat(TITLE_MAX + 1));
    expect(html).not.toContain('b'.repeat(BODY_MAX + 1));
  });

  it('never splits a surrogate pair when cutting', () => {
    expect(cap('😀😀😀', 2)).toBe('😀😀');
  });

  it('runs the commit that package.json pins', () => {
    const pkg = JSON.parse(packageJson) as { dependencies: Record<string, string> };
    expect(pkg.dependencies['handlebars-layouts']).toBe(`github:atabak-eghbal/handlebars-layouts#${REVIVED_COMMIT}`);
  });
});
