import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen">
      <div className="candlelight" aria-hidden="true" />
      <a className="skip-link" href="#main">
        Skip to the content
      </a>
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 sm:px-6">
        <header className="flex items-center justify-between py-2">
          <Link to="/" className="font-display text-2xl tracking-wide text-bone no-underline">
            Séance
          </Link>
          <p className="text-sm text-mist">Autopsies for abandoned npm repositories</p>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 pb-12 outline-none">
          {children}
        </main>
        <footer className="border-t border-fog py-6 text-sm text-mist">
          Every finding links to the public data it came from: GitHub, the npm registry, OSV.dev and endoflife.date.
        </footer>
      </div>
    </div>
  );
}
