import type { Autopsy, Finding, FindingKind, ResolvedDep, Severity, Verdict } from '../../core/types.js';
import { BadgeSnippet } from '../kit/BadgeSnippet.js';
import { KitDownload } from '../kit/KitDownload.js';
import { KitPanel } from '../kit/KitPanel.js';
import { KIND_LABEL, SEVERITY_LABEL, UNKNOWN_LABEL, formatAge, formatDate, pluralize } from '../lib/format.js';

// Class names are written out in full so Tailwind can see them.
const VERDICT_STYLE: Record<Verdict, string> = {
  Sleeping: 'border-ecto text-ecto',
  Dead: 'border-candle text-candle',
  'Long dead': 'border-rust text-rust',
  Fossilized: 'border-blood text-blood',
};
const SEVERITY_BADGE: Record<Severity, string> = {
  critical: 'bg-blood text-white',
  major: 'bg-rust text-ink',
  minor: 'bg-moss text-ink',
};
const SEVERITY_EDGE: Record<Severity, string> = {
  critical: 'border-l-blood',
  major: 'border-l-rust',
  minor: 'border-l-moss',
};

const linkClass = 'underline decoration-ink-soft underline-offset-2 hover:decoration-ink';

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={linkClass}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function VerdictStamp({ verdict }: { verdict: Verdict }) {
  return (
    <div className={`stamp inline-block rounded-sm border-4 bg-night px-4 py-1 ${VERDICT_STYLE[verdict]}`}>
      <p className="text-xs font-semibold uppercase tracking-widest text-mist">Verdict</p>
      <p className="whitespace-nowrap font-display text-4xl uppercase leading-tight tracking-wider">{verdict}</p>
    </div>
  );
}

/** Findings plus age penalty before the floor at 0, so a score of 0 can show how far past zero the repository fell. */
const rawDeductions = (autopsy: Autopsy): number => autopsy.findings.reduce((sum, f) => sum + f.deduction, 0) + autopsy.agePenalty;

function ScoreBreakdown({ autopsy }: { autopsy: Autopsy }) {
  const byKind = new Map<FindingKind, { count: number; points: number }>();
  for (const f of autopsy.findings) {
    const entry = byKind.get(f.kind) ?? { count: 0, points: 0 };
    byKind.set(f.kind, { count: entry.count + 1, points: entry.points + f.deduction });
  }
  const years = Math.floor(autopsy.ageDays / 365);
  return (
    <table className="mt-4 w-full text-sm">
      <caption className="mb-1 text-left font-display text-lg">How the score was reached</caption>
      <tbody>
        {[...byKind.entries()].map(([kind, { count, points }]) => (
          <tr key={kind} className="border-t border-ink/20">
            <th scope="row" className="py-1 pr-2 text-left font-normal">
              {KIND_LABEL[kind]} <span className="text-ink-soft">({count})</span>
            </th>
            <td className="py-1 text-right font-mono">−{points}</td>
          </tr>
        ))}
        <tr className="border-t border-ink/20">
          <th scope="row" className="py-1 pr-2 text-left font-normal">
            Age penalty <span className="text-ink-soft">({pluralize(years, 'full year')} since death)</span>
          </th>
          <td className="py-1 text-right font-mono">−{autopsy.agePenalty}</td>
        </tr>
        <tr className="border-t-2 border-ink font-semibold">
          <th scope="row" className="py-1 pr-2 text-left">
            Revivability heuristic
          </th>
          <td className="py-1 text-right font-mono">{autopsy.score}</td>
        </tr>
      </tbody>
    </table>
  );
}

function CauseCard({ finding, rank }: { finding: Finding; rank: number }) {
  const [first, ...rest] = finding.evidence;
  return (
    <li>
      <article className={`rounded-sm border border-ink/25 border-l-8 bg-paper p-3 ${SEVERITY_EDGE[finding.severity]}`}>
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display text-lg text-ink-soft">#{rank}</span>
          <span className={`rounded-sm px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${SEVERITY_BADGE[finding.severity]}`}>
            {SEVERITY_LABEL[finding.severity]}
          </span>
          <span className="font-display text-lg">{KIND_LABEL[finding.kind]}</span>
          <span className="ml-auto font-mono text-sm">{finding.deduction > 0 ? `−${finding.deduction} points` : 'no further deduction (kind cap reached)'}</span>
        </header>
        <h3 className="text-base font-semibold leading-snug">{finding.title}</h3>
        {first !== undefined && (
          <ul className="mt-1 space-y-1 text-sm">
            <EvidenceRow item={first} />
          </ul>
        )}
        {rest.length > 0 && (
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-ink-soft">
              {pluralize(rest.length, 'more evidence item')}
            </summary>
            <ul className="mt-1 space-y-1">
              {rest.map((item) => (
                <EvidenceRow key={`${item.label}:${item.url}`} item={item} />
              ))}
            </ul>
          </details>
        )}
      </article>
    </li>
  );
}

function EvidenceRow({ item }: { item: Finding['evidence'][number] }) {
  return (
    <li>
      <span className="text-ink-soft">{item.label}: </span>
      <span className="font-mono text-[0.8125rem]">{item.value}</span> <External href={item.url}>{item.source}</External>
    </li>
  );
}

function depNote(dep: ResolvedDep): string {
  switch (dep.status) {
    case 'resolved':
      return [dep.publishedAfterDeath === true ? 'Published after death: the lowest satisfying version.' : '', dep.reason ?? ''].filter(Boolean).join(' ');
    case 'missing':
      return 'Not on the npm registry.';
    case 'unknown':
      return 'Could not be fetched, so it is unknown.';
    case 'unresolved':
      return dep.reason ?? 'Could not be resolved.';
  }
}

function DependencyTable({ autopsy }: { autopsy: Autopsy }) {
  return (
    <section aria-labelledby="deps-title" className="mt-10">
      <h2 id="deps-title" className="font-display text-2xl">
        Dependencies at the time of death
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        A version marked locked is pinned by the repository's lockfile. Otherwise the range resolved to the highest version published on or before {formatDate(autopsy.timeOfDeath)}, marked estimated.
      </p>
      {autopsy.truncated !== null && (
        <p className="mt-2 rounded-sm border border-ink/40 bg-paper p-2 text-sm" role="note">
          Only the first {autopsy.dependencies.length} dependencies (production first) were analyzed.{' '}
          {pluralize(autopsy.truncated.skipped, 'dependency')} {autopsy.truncated.skipped === 1 ? 'was' : 'were'} skipped.
        </p>
      )}
      <table className="dep-table mt-3 w-full text-left text-sm">
        <caption className="sr-only">Dependencies, their declared ranges and the versions analyzed and whether each was locked or estimated</caption>
        <thead>
          <tr className="border-b-2 border-ink text-xs uppercase tracking-wide text-ink-soft">
            <th scope="col" className="py-1 pr-3 font-semibold">Package</th>
            <th scope="col" className="py-1 pr-3 font-semibold">Declared</th>
            <th scope="col" className="py-1 pr-3 font-semibold">Version</th>
            <th scope="col" className="py-1 pr-3 font-semibold">Version source</th>
            <th scope="col" className="py-1 font-semibold">Notes</th>
          </tr>
        </thead>
        <tbody>
          {autopsy.dependencies.map((dep) => (
            <tr key={dep.name} className="border-t border-ink/20 align-top">
              <td data-label="Package" className="py-1 pr-3 font-mono">
                {dep.name} <span className="font-sans text-xs text-ink-soft">{dep.kind === 'prod' ? 'prod' : 'dev'}</span>
              </td>
              <td data-label="Declared" className="py-1 pr-3 font-mono">{dep.range === '' ? '(empty)' : dep.range}</td>
              <td data-label="Version" className="py-1 pr-3 font-mono">
                {dep.status === 'resolved' && dep.version !== undefined ? dep.version : <span className="font-sans text-ink-soft">{dep.status}</span>}
              </td>
              <td data-label="Version source" className="py-1 pr-3">
                {dep.status === 'resolved' ? (dep.versionSource ?? 'estimated') : <span className="text-ink-soft">n/a</span>}
              </td>
              <td data-label="Notes" className="py-1">{depNote(dep)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {autopsy.dependencies.length === 0 && <p className="mt-2 text-sm">This repository declares no dependencies.</p>}
    </section>
  );
}

function SourcesConsulted({ autopsy }: { autopsy: Autopsy }) {
  const has = (s: Autopsy['unknownSections'][number]) => autopsy.unknownSections.includes(s);
  const sources: [string, boolean][] = [
    ['GitHub', !has('tree')],
    ['the npm registry', !has('packages')],
    ['OSV.dev', !has('vulns')],
    ['endoflife.date', !has('nodeCycles')],
  ];
  return (
    <section aria-labelledby="sources-title" className="mt-10 border-t border-ink/30 pt-4 text-sm">
      <h2 id="sources-title" className="font-display text-xl">
        Sources consulted
      </h2>
      <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
        {sources.map(([name, complete]) => (
          <li key={name}>
            <span aria-hidden="true">{complete ? '✓' : '△'}</span> {name}
            <span className="text-ink-soft"> ({complete ? 'complete' : 'incomplete'})</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-ink-soft">
        Evidence fetched on <span className="font-mono">{formatDate(autopsy.fetchedAt)}</span> · engine <span className="font-mono">{autopsy.engineVersion}</span>
      </p>
    </section>
  );
}

/** The death certificate. Live and recorded autopsies render through this one component. */
export function Certificate({ autopsy, recorded = false }: { autopsy: Autopsy; recorded?: boolean }) {
  const { repo } = autopsy;
  return (
    <article aria-labelledby="certificate-title" className="rounded-sm bg-paper p-4 text-ink shadow-[0_0_60px_rgb(242_165_65/0.12)] sm:p-6">
      <header className="border-b-2 border-ink pb-2">
        {recorded && (
          <p className="mb-1 inline-block rounded-sm bg-night px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-candle">
            Recorded autopsy, evidence fetched on {formatDate(autopsy.fetchedAt)}
          </p>
        )}
        <p className="font-display text-base uppercase tracking-[0.2em] text-ink-soft">Certificate of death</p>
        <h1 id="certificate-title" className="font-display text-3xl leading-tight sm:text-4xl">
          <External href={repo.htmlUrl}>
            {repo.owner}/{repo.name}
          </External>
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          {pluralize(repo.stars, 'star')} · {pluralize(repo.forks, 'fork')} · {pluralize(repo.openIssues, 'open issue')} ·{' '}
          {repo.license ?? 'no license'}
          {repo.archived ? ' · archived' : ''}
        </p>
      </header>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section aria-label="Summary">
          <dl>
            <dt className="text-xs font-semibold uppercase tracking-widest text-ink-soft">Time of death</dt>
            <dd className="font-mono text-3xl">{formatDate(autopsy.timeOfDeath)}</dd>
            <dd className="text-sm">
              {formatAge(autopsy.ageDays)} ago <span className="text-ink-soft">({pluralize(autopsy.ageDays, 'day')})</span>
            </dd>
          </dl>

          <div className="mt-3">
            <VerdictStamp verdict={autopsy.verdict} />
          </div>

          <div className="mt-4">
            <KitDownload key={`kit-top:${repo.owner}/${repo.name}`} autopsy={autopsy} label="Download the Kiro revival kit" />
          </div>

          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">Revivability heuristic</p>
            <p className="font-display text-5xl leading-none">
              {autopsy.score}
              <span className="font-sans text-lg text-ink-soft"> / 100</span>
            </p>
            <div
              role="meter"
              aria-label="Revivability heuristic"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={autopsy.score}
              className="mt-2 h-3 w-full overflow-hidden rounded-sm border border-ink bg-paper"
            >
              <div className="h-full bg-ink" style={{ width: `${autopsy.score}%` }} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">Higher means fewer known problems were found.</p>
            <p className="text-sm text-ink-soft">
              {autopsy.score === 0
                ? `Deductions add up to −${rawDeductions(autopsy)}, so the heuristic stops at 0.`
                : 'The heuristic never drops below 0.'}
            </p>
            {autopsy.unknownSections.length > 0 && (
              <p role="note" className="mt-3 rounded-sm border-2 border-ink p-2 text-sm">
                Some evidence could not be fetched: {autopsy.unknownSections.map((s) => UNKNOWN_LABEL[s]).join('; ')}. The score may be optimistic.
              </p>
            )}
            <ScoreBreakdown autopsy={autopsy} />
          </div>
        </section>

        <section aria-labelledby="causes-title">
          <h2 id="causes-title" className="font-display text-2xl">
            Causes of death <span className="font-sans text-base text-ink-soft">({autopsy.findings.length})</span>
          </h2>
          {autopsy.findings.length === 0 ? (
            <p className="mt-2">No cause of death was found in the evidence we could read.</p>
          ) : (
            <ol className="mt-2 space-y-2">
              {autopsy.findings.map((finding, i) => (
                <CauseCard key={finding.id} finding={finding} rank={i + 1} />
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Keyed so switching between recorded autopsies never shows another repository's confirmation or copy state. */}
      <KitPanel key={`kit:${repo.owner}/${repo.name}`} autopsy={autopsy} />
      <BadgeSnippet key={`badge:${repo.owner}/${repo.name}`} autopsy={autopsy} recorded={recorded} />
      <DependencyTable autopsy={autopsy} />
      <SourcesConsulted autopsy={autopsy} />
    </article>
  );
}
