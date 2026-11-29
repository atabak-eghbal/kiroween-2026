import { useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Certificate } from '../components/Certificate.js';
import { Ghost } from '../components/Ghost.js';
import { Layout } from '../components/Layout.js';
import { ProofStrip } from '../components/ProofStrip.js';
import { Resurrections } from '../components/Resurrections.js';
import { RevivedDemo } from '../components/RevivedDemo.js';
import { SearchForm } from '../components/SearchForm.js';
import { SNAPSHOTS, featuredSnapshot } from '../snapshots.js';

export default function Landing() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('autopsy');
  // The address bar is the single source of truth, so the "Raised from the dead" links can select a certificate.
  const shown = SNAPSHOTS.find((s) => s.key === requested) ?? featuredSnapshot();
  const key = shown?.key;
  const recordedRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const scrollTo = (location.state as { scrollToRecorded?: boolean } | null)?.scrollToRecorded === true;

  // Only links from the "Raised from the dead" section scroll; the switcher buttons stay where they are.
  useEffect(() => {
    if (scrollTo) recordedRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, [scrollTo, location.key]);

  return (
    <Layout>
      <section className="py-6 sm:py-10" aria-labelledby="hero-title">
        <h1 id="hero-title" className="max-w-3xl font-display text-4xl leading-tight sm:text-6xl">
          Inherited an abandoned npm dependency?
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-mist">Séance performs an autopsy from public data, then hands Kiro a revival plan.</p>
        <div className="mt-6 flex max-w-3xl flex-col items-end gap-2 sm:flex-row sm:items-end sm:gap-4">
          <div className="w-full min-w-0 flex-1">
            <SearchForm />
          </div>
          <Ghost />
        </div>
        <ProofStrip />
      </section>

      {shown !== undefined && (
        <section ref={recordedRef} aria-labelledby="recorded-title" className="mt-4 scroll-mt-4">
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
                onClick={() => setParams({ autopsy: s.key }, { replace: true })}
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
      <Resurrections />
      <RevivedDemo />
    </Layout>
  );
}
