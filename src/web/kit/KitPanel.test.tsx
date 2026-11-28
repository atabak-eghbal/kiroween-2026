// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { planTasks } from '../../core/kit/plan.js';
import { emptyAutopsy, everyKindAutopsy } from '../../core/kit/test-autopsies.js';
import type { Autopsy } from '../../core/types.js';
import { BadgeSnippet } from './BadgeSnippet.js';
import { KitPanel } from './KitPanel.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const withUnknown = (a: Autopsy): Autopsy => ({ ...a, unknownSections: ['packages', 'vulns'] });
const okDownload = () => vi.fn().mockResolvedValue({ ok: true, value: { fileName: 'old-lib-revival-kit.zip' } });

describe('KitPanel', () => {
  it('shows the how-to steps and the task count computed from the kit', () => {
    const autopsy = everyKindAutopsy();
    render(<KitPanel autopsy={autopsy} download={okDownload()} />);
    expect(screen.getByRole('heading', { name: 'How to use it with Kiro' })).toBeTruthy();
    expect(screen.getByText(`The kit holds ${planTasks(autopsy).length} revival tasks.`)).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('tells the user in one line to work isolated, without credentials, and to read install scripts first', () => {
    render(<KitPanel autopsy={emptyAutopsy()} download={okDownload()} />);
    expect(screen.getByText(/isolated checkout or container without credentials, and read the package's install scripts before the first install/)).toBeTruthy();
  });

  it('says so when the kit holds only the baseline task', () => {
    render(<KitPanel autopsy={emptyAutopsy()} download={okDownload()} />);
    expect(screen.getByText('The kit holds 1 revival task: the baseline. No other work was found.')).toBeTruthy();
  });

  it('downloads directly from the autopsy on screen when nothing is unknown', async () => {
    const autopsy = everyKindAutopsy();
    const download = okDownload();
    render(<KitPanel autopsy={autopsy} download={download} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download revival kit' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Downloaded old-lib-revival-kit.zip.'));
    expect(download).toHaveBeenCalledTimes(1);
    expect(download).toHaveBeenCalledWith(autopsy);
    expect(screen.queryByText('Some of the evidence is still missing…')).toBeNull();
  });

  it('asks for confirmation first when sections are unknown, naming them in plain words', async () => {
    const download = okDownload();
    render(<KitPanel autopsy={withUnknown(everyKindAutopsy())} download={download} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download revival kit' }));
    expect(download).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Some of the evidence is still missing…' })).toBeTruthy();
    expect(screen.getByText('Séance could not read the npm registry and OSV.dev, so the kit may miss problems.')).toBeTruthy();
    expect(screen.getByText('Download anyway, or try the autopsy again in a minute.')).toBeTruthy();
    expect(document.activeElement?.textContent).toBe('Some of the evidence is still missing…');

    fireEvent.click(screen.getByRole('button', { name: 'Download anyway' }));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
  });

  it('builds nothing when the user cancels', () => {
    const download = okDownload();
    render(<KitPanel autopsy={withUnknown(everyKindAutopsy())} download={download} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download revival kit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(download).not.toHaveBeenCalled();
    expect(screen.queryByText('Some of the evidence is still missing…')).toBeNull();
    expect(screen.getByRole('button', { name: 'Download revival kit' })).toBeTruthy();
  });

  it('shows the zip-failure message and keeps the page, without raw error text', async () => {
    const download = vi.fn().mockResolvedValue({ ok: false, error: { code: 'zip_failed' } });
    render(<KitPanel autopsy={everyKindAutopsy()} download={download} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download revival kit' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('The kit refused to leave the crypt.Your browser could not build the zip.Reload the page and try again.');
    expect(screen.getByRole('heading', { name: 'How to use it with Kiro' })).toBeTruthy();
  });
});

describe('BadgeSnippet', () => {
  const autopsy = everyKindAutopsy();
  const snippet = '[![Séance revivability](https://seance.test/api/badge?repo=octo/old-lib)](https://seance.test/r/octo/old-lib)';

  it('shows the Markdown snippet with the owner and repository as the autopsy reports them', () => {
    render(<BadgeSnippet autopsy={autopsy} origin="https://seance.test" />);
    expect((screen.getByLabelText('Markdown snippet for the revivability badge') as HTMLTextAreaElement).value).toBe(snippet);
  });

  it('copies and announces "Copied" in a status region', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<BadgeSnippet autopsy={autopsy} origin="https://seance.test" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Copied'));
    expect(writeText).toHaveBeenCalledWith(snippet);
  });

  it('selects the text and says to press Ctrl+C when the browser blocks the clipboard', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    render(<BadgeSnippet autopsy={autopsy} origin="https://seance.test" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Your browser blocked copying. Press Ctrl+C to copy the selected text.'));
    const field = screen.getByLabelText('Markdown snippet for the revivability badge') as HTMLTextAreaElement;
    expect(document.activeElement).toBe(field);
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(snippet);
  });

  it('loads the badge preview for a live certificate only', () => {
    const { unmount } = render(<BadgeSnippet autopsy={autopsy} origin="https://seance.test" />);
    expect(screen.getByRole('img').getAttribute('src')).toBe('/api/badge?repo=octo/old-lib');
    unmount();
    render(<BadgeSnippet autopsy={autopsy} recorded origin="https://seance.test" />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByLabelText('Markdown snippet for the revivability badge')).toBeTruthy();
  });
});
