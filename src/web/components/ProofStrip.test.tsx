// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RESURRECTIONS } from '../resurrections.js';
import type { Resurrection } from '../resurrections.js';
import { ProofStrip } from './ProofStrip.js';

afterEach(cleanup);
const show = (items?: Resurrection[]) =>
  render(
    <MemoryRouter>
      <ProofStrip {...(items ? { items } : {})} />
    </MemoryRouter>,
  );
const r = RESURRECTIONS[0]!;

describe('ProofStrip', () => {
  it('renders nothing without resurrections', () => {
    expect(show([]).container.textContent).toBe('');
  });

  it('states the crash, the passing count and green CI from the data', () => {
    show();
    const strip = screen.getByRole('complementary');
    expect(strip.textContent).toContain(r.repo);
    expect(strip.textContent).toContain(r.before.test.error);
    expect(strip.textContent).toContain(`${r.after.test.passing}/${r.revival.testsAfter} tests passing`);
    expect(strip.textContent).toContain('green CI');
  });

  it('omits "green CI" when the run did not succeed', () => {
    show([{ ...r, after: { ...r.after, ciRun: { ...r.after.ciRun, conclusion: 'failure' } } }]);
    expect(screen.getByRole('complementary').textContent).not.toContain('green CI');
  });

  it('links to the recorded autopsy, the fork and the CI run', () => {
    show();
    expect(screen.getByRole('link', { name: 'Open recorded autopsy' }).getAttribute('href')).toBe(`/?autopsy=${r.key}`);
    expect(screen.getByRole('link', { name: 'Revived fork' }).getAttribute('href')).toBe(r.after.fork);
    expect(screen.getByRole('link', { name: 'Green CI run' }).getAttribute('href')).toBe(r.after.ciRun.url);
  });
});
