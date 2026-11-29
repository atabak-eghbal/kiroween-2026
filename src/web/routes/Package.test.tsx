// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAutopsy } from '../lib/api.js';
import Package from './Package.js';

const errorResponse = (code: string, message: string, status: number) => Response.json({ error: { code, message } }, { status });
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/p" element={<Package />} />
      </Routes>
    </MemoryRouter>,
  );

describe('npm package route', () => {
  it('opens directly with one same-origin call, no registry call, and retries a transient failure', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(errorResponse('npm_unavailable', 'Séance could not retrieve repository information for “@scope/name” from the npm registry.', 503)));
    renderAt('/p?name=%40scope%2Fname');
    await screen.findByText('The registry is quiet.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url.startsWith('/api/autopsy?repo=')).toBe(true);
    expect(new URL(url, 'https://x.test').searchParams.get('repo')).toBe('https://www.npmjs.com/package/@scope/name');
    expect(screen.getByText('npm · @scope/name')).toBeTruthy();
    // The field stays editable throughout.
    const field = screen.getByLabelText('GitHub repository or npm package') as HTMLInputElement;
    expect(field.value).toBe('@scope/name');
    expect(field.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await screen.findByText('The registry is quiet.');
    expect(fetchMock.mock.calls.every(([u]) => String(u).startsWith('/api/autopsy'))).toBe(true);
  });

  it('offers an edit action, not a retry, for a permanent error', async () => {
    fetchMock.mockResolvedValue(errorResponse('npm_not_found', 'The public npm registry has no published package named “zzz”.', 404));
    renderAt('/p?name=zzz');
    await screen.findByText('No package by that name.');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit the field' }));
    expect(document.activeElement).toBe(screen.getByLabelText('GitHub repository or npm package'));
  });

  it('makes no API call for an unreadable name and says so', async () => {
    renderAt('/p?name=%40scope');
    await screen.findByText('The package label is smudged.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aborts a stale request when the route unmounts', async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return new Promise(() => undefined);
    });
    const view = renderAt('/p?name=morgan');
    await waitFor(() => expect(signal).toBeDefined());
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });
});

describe('fetchAutopsy query', () => {
  it('serializes the outer query so +, @, / and % survive', async () => {
    fetchMock.mockResolvedValue(errorResponse('invalid_repo', 'x.', 400));
    await fetchAutopsy('a+b@c/d%40', new AbortController().signal);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(new URL(url, 'https://x.test').searchParams.get('repo')).toBe('a+b@c/d%40');
  });
});
