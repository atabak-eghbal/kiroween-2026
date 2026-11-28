// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { RESURRECTIONS } from '../resurrections.js';
import type { Resurrection } from '../resurrections.js';
import { Resurrections } from './Resurrections.js';

afterEach(cleanup);
const show = (items?: Resurrection[]) =>
  render(
    <MemoryRouter>
      <Resurrections {...(items ? { items } : {})} />
    </MemoryRouter>,
  );

describe('Resurrections', () => {
  const r = RESURRECTIONS[0]!;

  it('renders nothing for an empty list (2.7)', () => {
    const { container } = show([]);
    expect(container.textContent).toBe('');
  });

  it('shows the before card from the data (2.3)', () => {
    show();
    const before = screen.getByRole('region', { name: `Before: ${r.repo}` });
    expect(within(before).getByText(r.before.test.error)).toBeTruthy();
    expect(within(before).getByText(r.lastUpstreamCommit.date)).toBeTruthy();
    const link = within(before).getByRole('link', { name: new RegExp(`Score ${r.autopsy.score}, ${r.autopsy.verdict}`) });
    expect(link.getAttribute('href')).toBe(`/?autopsy=${r.key}`);
  });

  it('shows the after card from the data (2.4)', () => {
    show();
    const after = screen.getByRole('region', { name: `After: ${r.repo}` });
    expect(within(after).getByText(`${r.after.test.passing}/${r.revival.testsAfter} tests passing`)).toBeTruthy();
    expect(within(after).getByRole('link', { name: 'Revived fork' }).getAttribute('href')).toBe(r.after.fork);
    expect(within(after).getByRole('link', { name: /Green CI run/ }).getAttribute('href')).toBe(r.after.ciRun.url);
  });

  it('shows the first-attempt line (2.5) and the heading', () => {
    show();
    expect(screen.getByRole('heading', { name: 'Raised from the dead' })).toBeTruthy();
    expect(screen.getByText(`First attempt: ${r.revival.firstAttempt}`)).toBeTruthy();
  });

  // Property 3, validates 2.3, 2.4, 4.1
  it('renders whatever numbers the data holds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 1, max: 999 }), (score, passing) => {
        const item: Resurrection = {
          ...r,
          autopsy: { ...r.autopsy, score },
          revival: { ...r.revival, testsAfter: passing },
          after: { ...r.after, test: { ...r.after.test, passing } },
        };
        const { unmount } = show([item]);
        expect(screen.getByText(`${passing}/${passing} tests passing`)).toBeTruthy();
        expect(screen.getByRole('link', { name: new RegExp(`Score ${score},`) })).toBeTruthy();
        unmount();
      }),
      { numRuns: 200 },
    );
  });
});
