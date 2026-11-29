// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RESURRECTIONS } from '../resurrections.js';
import { BODY_MAX, TITLE_MAX } from '../revived/demo.js';
import { RevivedDemo } from './RevivedDemo.js';

afterEach(cleanup);
const r = RESURRECTIONS[0]!;
const show = (items?: typeof RESURRECTIONS) =>
  render(
    <MemoryRouter>
      <RevivedDemo {...(items ? { items } : {})} />
    </MemoryRouter>,
  );
const frame = () => screen.getByTitle('Rendered output of the revived handlebars-layouts') as HTMLIFrameElement;

describe('RevivedDemo', () => {
  it('renders nothing without a handlebars-layouts resurrection (4.5)', () => {
    const { container } = show([]);
    expect(container.textContent).toBe('');
  });

  it('is honest about what runs and why the original is not used (4.1 to 4.3)', () => {
    show();
    expect(screen.getByText(/Running handlebars-layouts from the revived fork \(commit/).textContent).toContain('ee2107b) in your browser');
    expect(screen.getByText(/This runs the revived code, not the original\./).textContent).toContain(`crashed on install on Node 24`);
    expect(screen.getByText(r.before.test.error)).toBeTruthy();
  });

  it('links the fork, the CI run and the recorded autopsy (4.4)', () => {
    show();
    expect(screen.getByRole('link', { name: 'Revived fork' }).getAttribute('href')).toBe(r.after.fork);
    expect(screen.getByRole('link', { name: /Green CI run/ }).getAttribute('href')).toBe(r.after.ciRun.url);
    expect(screen.getByRole('link', { name: 'Open recorded autopsy' }).getAttribute('href')).toBe(`/?autopsy=${r.key}`);
  });

  it('renders into a sandboxed iframe with no permissions and updates live (2.4, 2.5)', () => {
    show();
    expect(frame().getAttribute('sandbox')).toBe('');
    fireEvent.change(screen.getByLabelText('Page title'), { target: { value: 'Boo <b>' } });
    fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Raised' } });
    const html = frame().getAttribute('srcdoc') ?? '';
    expect(html).toContain('<h1>Boo &lt;b&gt;</h1>');
    expect(html).toContain('<main>Raised</main>');
  });

  it('caps the inputs (2.3)', () => {
    show();
    expect((screen.getByLabelText('Page title') as HTMLInputElement).maxLength).toBe(TITLE_MAX);
    expect((screen.getByLabelText('Body') as HTMLTextAreaElement).maxLength).toBe(BODY_MAX);
  });
});
