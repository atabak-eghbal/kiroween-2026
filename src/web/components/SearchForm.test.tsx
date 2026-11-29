// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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
    expect(screen.getByLabelText('GitHub repository or npm package')).toBeTruthy();
  });

  it('answers a bad paste with a headline, the plain sentence and a valid example', () => {
    render(
      <MemoryRouter>
        <SearchForm />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('GitHub repository or npm package'), { target: { value: 'not a repo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Begin autopsy' }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('That is not a grave I recognize.');
    expect(alert.textContent).toContain('github.com/owner/repo');
  });
});

describe('SearchForm: project input', () => {
  function renderForm() {
    return render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<SearchForm />} />
          <Route path="/r/:owner/:repo" element={<Where name="github" />} />
          <Route path="/p" element={<Where name="npm" />} />
        </Routes>
      </MemoryRouter>,
    );
  }
  function Where({ name }: { name: string }) {
    const location = useLocation();
    return <p data-testid="where">{`${name}:${location.pathname}${location.search}`}</p>;
  }
  const submit = (value: string) => {
    fireEvent.change(screen.getByLabelText('GitHub repository or npm package'), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Begin autopsy' }));
  };

  it.each([
    ['git@github.com:Owner/Repo.git', 'github:/r/Owner/Repo'],
    ['expressjs/morgan', 'github:/r/expressjs/morgan'],
    ['morgan', 'npm:/p?name=morgan'],
    ['https://www.npmjs.com/package/@scope/name', 'npm:/p?name=%40scope%2Fname'],
  ])('%s navigates to %s', (input, expected) => {
    renderForm();
    submit(input);
    expect(screen.getByTestId('where').textContent).toBe(expected);
  });

  it.each([
    ['github.com/expressjs', 'One name short of a séance.', 'needs a repository name'],
    ['https://gitlab.com/o/r', 'The trail leaves GitHub.', 'cannot read repository links from “gitlab.com”'],
    ['@scope', 'The package label is smudged.', 'could not read an npm package name'],
    ['x'.repeat(2049), 'That is not a grave I recognize.', 'exceeds 2,048 characters'],
  ])('rejects %s inline with headline, sentence and action, and stays on the page', (input, headline, sentence) => {
    renderForm();
    submit(input);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain(headline);
    expect(alert.textContent).toContain(sentence);
    expect(screen.queryByTestId('where')).toBeNull();
    const field = screen.getByLabelText('GitHub repository or npm package');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toContain(alert.id);
  });

  it('shows the examples and the default-branch explanation', () => {
    renderForm();
    expect(document.body.textContent).toContain('github.com/owner/repo');
    expect(document.body.textContent).toContain('morgan');
    expect(document.body.textContent).toContain('repository root on its default branch');
  });
});
