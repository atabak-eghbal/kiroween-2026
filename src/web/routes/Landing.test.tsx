// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import Landing from './Landing.js';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});
afterEach(cleanup);
const open = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Landing />
    </MemoryRouter>,
  );
const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);

describe('Landing', () => {
  it('keeps kriskowal/q featured and offers handlebars-layouts in the switcher', () => {
    open('/');
    expect(pressed()).toEqual(['kriskowal/q']);
    expect(screen.getByRole('button', { name: 'shannonmoeller/handlebars-layouts' })).toBeTruthy();
  });

  it('shows the requested recorded certificate', () => {
    open('/?autopsy=shannonmoeller__handlebars-layouts');
    expect(pressed()).toEqual(['shannonmoeller/handlebars-layouts']);
  });

  it('falls back to the featured one for an unknown key', () => {
    open('/?autopsy=nope');
    expect(pressed()).toEqual(['kriskowal/q']);
  });

  it('places "Raised from the dead" after the recorded certificate', () => {
    open('/');
    const recorded = screen.getByRole('heading', { name: 'See one first' });
    const raised = screen.getByRole('heading', { name: 'Raised from the dead' });
    expect(recorded.compareDocumentPosition(raised) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
