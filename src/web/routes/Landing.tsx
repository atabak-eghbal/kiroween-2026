import { useState } from 'react';
import { Certificate } from '../components/Certificate.js';
import { Ghost } from '../components/Ghost.js';
import { Layout } from '../components/Layout.js';
import { SearchForm } from '../components/SearchForm.js';
import { SNAPSHOTS, featuredSnapshot } from '../snapshots.js';

export default function Landing() {
  const [key, setKey] = useState(() => featuredSnapshot()?.key);
  const shown = SNAPSHOTS.find((s) => s.key === key);
  return (
    <Layout>
      <section className="py-6 sm:py-10" aria-labelledby="hero-title">
        <h1 id="hero-title" className="max-w-3xl font-display text-4xl leading-tight sm:text-6xl">
          Raise an abandoned repository from the dead.
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-mist">
          Paste a GitHub repository. Séance reads the public evidence, issues a death certificate with a revivability score, and
          every cause of death links to its source.
        </p>
        <div className="mt-6 flex max-w-3xl items-end gap-4">
          <div className="min-w-0 flex-1">
            <SearchForm />
          </div>
          <Ghost className="hidden sm:block" />
        </div>
      </section>

      {shown !== undefined && (
        <section aria-labelledby="recorded-title" className="mt-4">
          <h2 id="recorded-title" className="font-display text-2xl">
            See one first
          </h2>
          <p className="mt-1 text-mist">These autopsies are recorded, so they open instantly with no network calls.</p>
          <div role="group" aria-label="Recorded autopsies" className="my-4 flex flex-wrap gap-2">
            {SNAPSHOTS.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={s.key === key}
                onClick={() => setKey(s.key)}
                className={`rounded-sm border px-3 py-1.5 font-mono text-sm ${
                  s.key === key ? 'border-candle bg-candle text-night' : 'border-mist bg-fog text-bone hover:border-candle'
                }`}
              >
                {s.autopsy.repo.owner}/{s.autopsy.repo.name}
              </button>
            ))}
          </div>
          <Certificate autopsy={shown.autopsy} recorded />
        </section>
      )}
    </Layout>
  );
}
