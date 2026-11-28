import { useEffect, useRef, useState } from 'react';
import { describeUnknown, kitAvailability } from '../../core/kit/availability.js';
import { planTasks } from '../../core/kit/plan.js';
import type { Autopsy, Result } from '../../core/types.js';
import { Ghost } from '../components/Ghost.js';
import { pluralize } from '../lib/format.js';
import { downloadKit } from './zip.js';
import type { KitDownloadError } from './zip.js';

type Download = (autopsy: Autopsy) => Promise<Result<{ fileName: string }, KitDownloadError>>;
type View = 'idle' | 'confirming' | 'building' | 'done' | 'failed';

const buttonClass = 'rounded-sm border-2 border-night bg-night px-4 py-2 font-semibold text-candle hover:brightness-125';
const secondaryClass = 'rounded-sm border-2 border-night bg-paper px-4 py-2 font-semibold text-ink hover:bg-white/40';

/** "the npm registry and OSV.dev", "a, b and c". */
const joinNames = (names: string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * Revival kit download and the "How to use it with Kiro" panel (Requirements 7 to 9). With unknown sections the first
 * click asks for confirmation instead of downloading. `download` is injectable so tests need no browser download.
 */
export function KitPanel({ autopsy, download = downloadKit }: { autopsy: Autopsy; download?: Download }) {
  const [view, setView] = useState<View>('idle');
  const [fileName, setFileName] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const availability = kitAvailability(autopsy);
  const taskCount = planTasks(autopsy).length;

  // Move focus to the confirmation or error so keyboard and screen-reader users land on it (no focus trap needed).
  useEffect(() => {
    if (view === 'confirming' || view === 'failed') headingRef.current?.focus();
  }, [view]);

  async function run() {
    setView('building');
    const result = await download(autopsy);
    if (result.ok) {
      setFileName(result.value.fileName);
      setView('done');
    } else {
      setView('failed');
    }
  }

  const onDownloadClick = () => {
    if (availability.status === 'needs-confirmation') setView('confirming');
    else void run();
  };

  return (
    <section aria-labelledby="kit-title" className="mt-10 border-t border-ink/30 pt-4">
      <h2 id="kit-title" className="font-display text-2xl">
        The revival kit
      </h2>
      <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onDownloadClick} disabled={view === 'building'} className={buttonClass}>
              Download revival kit
            </button>
            <Ghost className="hidden sm:block" />
          </div>
          <p role="status" className="mt-2 text-sm">
            {view === 'building' && 'Building the kit…'}
            {view === 'done' && `Downloaded ${fileName}.`}
          </p>

          {view === 'confirming' && availability.status === 'needs-confirmation' && (
            <div className="mt-3 rounded-sm border-2 border-ink p-3" role="group" aria-labelledby="kit-confirm-title">
              <h3 id="kit-confirm-title" ref={headingRef} tabIndex={-1} className="font-display text-xl">
                Some of the evidence is still missing…
              </h3>
              <p className="mt-1">Séance could not read {joinNames(describeUnknown(availability.unknown))}, so the kit may miss problems.</p>
              <p className="mt-1 text-ink-soft">Download anyway, or try the autopsy again in a minute.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void run()} className={buttonClass}>
                  Download anyway
                </button>
                <button type="button" onClick={() => setView('idle')} className={secondaryClass}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {view === 'failed' && (
            <div className="mt-3 rounded-sm border-2 border-ink p-3" role="alert">
              <h3 ref={headingRef} tabIndex={-1} className="font-display text-xl">
                The kit refused to leave the crypt.
              </h3>
              <p className="mt-1">Your browser could not build the zip.</p>
              <p className="mt-1 text-ink-soft">Reload the page and try again.</p>
            </div>
          )}
        </div>

        <div className="rounded-sm border border-ink/25 bg-paper p-3">
          <h3 className="font-display text-xl">How to use it with Kiro</h3>
          <p className="mt-1 text-sm text-ink-soft">
            {taskCount === 1 ? 'The kit holds 1 revival task: the baseline. No other work was found.' : `The kit holds ${pluralize(taskCount, 'revival task')}.`}
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Unzip the file into the root of the repository. It creates a .kiro folder there and nothing else.</li>
            <li>Open the repository in Kiro.</li>
            <li>Open the spec named revival and run its tasks, starting from the first one.</li>
          </ol>
        </div>
      </div>
    </section>
  );
}
