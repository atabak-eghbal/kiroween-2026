import { Link } from 'react-router-dom';
import { RESURRECTIONS } from '../resurrections.js';
import type { Resurrection } from '../resurrections.js';

const linkClass = 'text-candle underline underline-offset-2 hover:text-bone';

function Before({ r }: { r: Resurrection }) {
  return (
    <section aria-label={`Before: ${r.repo}`} className="rounded-sm border border-blood bg-fog p-4">
      <p className="inline-block rounded-sm bg-blood px-2 py-0.5 text-sm font-semibold text-white">Before</p>
      <dl className="mt-3 space-y-2 text-sm">
        <div>
          <dt className="text-mist">Last upstream commit</dt>
          <dd className="font-mono">{r.lastUpstreamCommit.date}</dd>
        </div>
        <div>
          <dt className="text-mist">Autopsy</dt>
          <dd>
            <Link to={`/?autopsy=${r.key}`} state={{ scrollToRecorded: true }} className={linkClass}>
              Score <span className="font-mono">{r.autopsy.score}</span>, {r.autopsy.verdict}
            </Link>{' '}
            <span className="text-mist">
              (<span className="font-mono">{r.autopsy.findings}</span> findings)
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-mist">npm install</dt>
          <dd className="font-mono">exit code {r.before.install.exitCode}</dd>
        </div>
        <div>
          <dt className="text-mist">npm test (exit code {r.before.test.exitCode})</dt>
          <dd className="mt-1 border-l-4 border-blood bg-night px-3 py-2 font-mono text-bone">{r.before.test.error}</dd>
        </div>
      </dl>
    </section>
  );
}

function After({ r }: { r: Resurrection }) {
  const green = r.after.install.exitCode === 0 && r.after.test.exitCode === 0;
  return (
    <section aria-label={`After: ${r.repo}`} className="rounded-sm border border-ecto bg-fog p-4">
      <p className="inline-block rounded-sm bg-ecto px-2 py-0.5 text-sm font-semibold text-night">After</p>
      <dl className="mt-3 space-y-2 text-sm">
        <div>
          <dt className="text-mist">npm install</dt>
          <dd className="text-ecto">
            {r.after.install.exitCode === 0 ? 'Clean install' : 'Install failed'}{' '}
            <span className="font-mono">(exit code {r.after.install.exitCode})</span>
          </dd>
        </div>
        <div>
          <dt className="text-mist">npm test</dt>
          <dd className={`font-mono text-lg ${green ? 'text-ecto' : 'text-bone'}`}>
            {r.after.test.passing}/{r.revival.testsAfter} tests passing
          </dd>
        </div>
        <div>
          <dt className="text-mist">Proof</dt>
          <dd className="flex flex-col gap-1">
            <a href={r.after.fork} className={linkClass}>
              Revived fork
            </a>
            <a href={r.after.ciRun.url} className={linkClass}>
              Green CI run ({r.after.ciRun.conclusion})
            </a>
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function Resurrections({ items = RESURRECTIONS }: { items?: Resurrection[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="resurrected-title" className="mt-12">
      <h2 id="resurrected-title" className="font-display text-2xl">
        Raised from the dead
      </h2>
      <p className="mt-1 text-mist">A real repository, revived by Kiro following a Séance revival kit. Recorded facts, no live calls.</p>
      <div className="mt-4 space-y-8">
        {items.map((r) => (
          <article key={r.key} aria-label={r.repo}>
            <h3 className="font-mono text-lg">
              <a href={r.upstreamUrl} className={linkClass}>
                {r.repo}
              </a>
            </h3>
            <div className="mt-3 grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr]">
              <Before r={r} />
              <p aria-hidden="true" className="self-center text-center text-2xl text-mist">
                <span className="md:hidden">↓</span>
                <span className="hidden md:inline">→</span>
              </p>
              <After r={r} />
            </div>
            <p className="mt-3 text-sm text-mist">First attempt: {r.revival.firstAttempt}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
