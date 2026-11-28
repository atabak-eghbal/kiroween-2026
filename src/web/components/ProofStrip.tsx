import { coerce } from 'semver';
import { Link } from 'react-router-dom';
import { RESURRECTIONS } from '../resurrections.js';
import type { Resurrection } from '../resurrections.js';

const linkClass = 'text-candle underline underline-offset-2 hover:text-bone';

/** "v24.22.3" -> "24"; falls back to the recorded string when it is not a version. */
const nodeMajor = (version: string): string => String(coerce(version)?.major ?? version);

/**
 * A one-line proof under the form: a real repository that crashed, then passed after Kiro followed the kit. Every
 * value comes from the recorded resurrection; "green CI" only appears when the data says so.
 */
export function ProofStrip({ items = RESURRECTIONS }: { items?: Resurrection[] }) {
  const r = items[0];
  if (r === undefined) return null;
  const green = r.after.install.exitCode === 0 && r.after.test.exitCode === 0 && r.after.ciRun.conclusion === 'success';
  return (
    <aside aria-label={`Proof: ${r.repo} revived`} className="mt-5 max-w-3xl rounded-sm border border-ecto bg-fog p-3 text-sm">
      <p>
        <span className="font-mono">{r.repo}</span>: crashed on Node {nodeMajor(r.before.node)} (<span className="font-mono">{r.before.test.error}</span>) →{' '}
        <span className="font-mono text-ecto">
          {r.after.test.passing}/{r.revival.testsAfter} tests passing
        </span>
        {green && ' · green CI'}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <Link to={`/?autopsy=${r.key}`} state={{ scrollToRecorded: true }} className={linkClass}>
          Open recorded autopsy
        </Link>
        <a href={r.after.fork} className={linkClass}>
          Revived fork
        </a>
        <a href={r.after.ciRun.url} className={linkClass}>
          Green CI run
        </a>
      </p>
    </aside>
  );
}
