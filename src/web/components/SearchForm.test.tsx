// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchForm } from './SearchForm.js';

afterEach(cleanup);

describe('SearchForm', () => {
  it('labels the input for the audience', () => {
    render(
      <MemoryRouter>
        <SearchForm />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Public GitHub npm repository')).toBeTruthy();
  });

  it('answers a bad paste with a headline, the plain sentence and a valid example', () => {
    render(
      <MemoryRouter>
        <SearchForm />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Public GitHub npm repository'), { target: { value: 'nonsense' } });
    fireEvent.click(screen.getByRole('button', { name: 'Begin autopsy' }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('That is not a grave I recognize.');
    expect(alert.textContent).toContain('github.com/owner/repo');
  });
});
