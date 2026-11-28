import { useEffect, useState } from 'react';

const SOURCES = ['GitHub', 'the npm registry', 'OSV.dev', 'endoflife.date'] as const;
const STEP_MS = 900;

const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The autopsy is one API call, so it cannot report per-source progress. The sources are revealed on a timer and the
 * copy only says they are being consulted; the certificate's "Sources consulted" list marks them complete.
 */
export function Loading({ repo }: { repo: string }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? SOURCES.length : 1));

  useEffect(() => {
    if (shown >= SOURCES.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <section aria-live="polite" aria-busy="true" className="rounded-sm border border-fog bg-fog p-5 text-bone sm:p-6">
      <h2 className="font-display text-2xl">The séance has begun…</h2>
      <p className="mt-1 text-mist">
        Summoning the evidence for <span className="font-mono text-bone">{repo}</span>. This can take a little while.
      </p>
      <ul className="mt-4 space-y-2">
        {SOURCES.slice(0, shown).map((name) => (
          <li key={name} className="flex items-center gap-3">
            <span className="pulse inline-block size-2.5 rounded-full bg-candle" aria-hidden="true" />
            Consulting {name}…
          </li>
        ))}
      </ul>
    </section>
  );
}
