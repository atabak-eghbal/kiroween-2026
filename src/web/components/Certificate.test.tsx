// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { everyKindAutopsy } from '../../core/kit/test-autopsies.js';
import type { Autopsy } from '../../core/types.js';
import { Certificate } from './Certificate.js';

afterEach(cleanup);

describe('Certificate dependency table', () => {
  it('labels each resolved version as locked or estimated, and reads a missing label as estimated', () => {
    const base = everyKindAutopsy();
    const autopsy: Autopsy = {
      ...base,
      dependencies: base.dependencies.map((d, i) => (d.status !== 'resolved' ? d : i === 0 ? { ...d, versionSource: 'locked' as const } : (Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'versionSource')) as typeof d))),
    };
    render(
      <MemoryRouter>
        <Certificate autopsy={autopsy} recorded />
      </MemoryRouter>,
    );
    const table = screen.getByRole('table', { name: /Dependencies, their declared/ });
    expect(within(table).getByRole('columnheader', { name: 'Version source' })).toBeTruthy();
    const rows = within(table).getAllByRole('row').slice(1);
    const first = rows[0] as HTMLElement;
    expect(within(first).getByText('locked')).toBeTruthy();
    expect(within(table).getAllByText('estimated').length).toBeGreaterThan(0);
  });
});
