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
  it('features handlebars-layouts and keeps kriskowal/q in the switcher', () => {
    open('/');
    expect(pressed()).toEqual(['shannonmoeller/handlebars-layouts']);
    expect(screen.getByRole('button', { name: 'kriskowal/q' })).toBeTruthy();
  });

  it('shows the requested recorded certificate', () => {
    open('/?autopsy=kriskowal__q');
    expect(pressed()).toEqual(['kriskowal/q']);
  });

  it('falls back to the featured one for an unknown key', () => {
    open('/?autopsy=nope');
    expect(pressed()).toEqual(['shannonmoeller/handlebars-layouts']);
  });

  it('places "Raised from the dead" after the recorded certificate', () => {
    open('/');
    const recorded = screen.getByRole('heading', { name: 'See one first' });
    const raised = screen.getByRole('heading', { name: 'Raised from the dead' });
    expect(recorded.compareDocumentPosition(raised) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('places "Try the revived library" right after "Raised from the dead"', () => {
    open('/');
    const raised = screen.getByRole('heading', { name: 'Raised from the dead' });
    const demo = screen.getByRole('heading', { name: 'Try the revived library' });
    expect(raised.compareDocumentPosition(demo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names the user, the payoff and Kiro in the hero', () => {
    open('/');
    expect(screen.getByRole('heading', { level: 1, name: 'Inherited an abandoned npm dependency?' })).toBeTruthy();
    expect(screen.getByText('Séance performs an autopsy from public data, then hands Kiro a revival plan.')).toBeTruthy();
  });

  it('puts the proof strip directly after the form and before the recorded certificate', () => {
    open('/');
    const form = screen.getByRole('form', { name: 'Start an autopsy' });
    const strip = screen.getByRole('complementary');
    const recorded = screen.getByRole('heading', { name: 'See one first' });
    expect(form.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(strip.compareDocumentPosition(recorded) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('offers the kit download in the certificate summary, before the findings', () => {
    open('/');
    const top = screen.getByRole('button', { name: 'Download the Kiro revival kit' });
    const findings = screen.getByRole('heading', { name: /Causes of death/ });
    expect(top.compareDocumentPosition(findings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download revival kit' })).toBeTruthy();
  });

  it('calls the number a heuristic and labels era-resolved versions as estimated', () => {
    open('/?autopsy=shannonmoeller__handlebars-layouts');
    expect(screen.getAllByText(/Revivability heuristic/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Higher means fewer known problems were found/)).toBeTruthy();
    expect(screen.getByText(/Deductions add up to −\d+, so the heuristic stops at 0\./)).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Version source' })).toBeTruthy();
    expect(screen.getAllByText('estimated').length).toBeGreaterThan(0);
  });
});
