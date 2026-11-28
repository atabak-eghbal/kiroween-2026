import { useEffect, useId, useRef, useState } from 'react';
import { describeUnknown, kitAvailability } from '../../core/kit/availability.js';
import type { Autopsy, Result } from '../../core/types.js';
import { downloadKit } from './zip.js';
import type { KitDownloadError } from './zip.js';

export type Download = (autopsy: Autopsy) => Promise<Result<{ fileName: string }, KitDownloadError>>;
type View = 'idle' | 'confirming' | 'building' | 'done' | 'failed';

const buttonClass = 'rounded-sm border-2 border-night bg-night px-4 py-2 font-semibold text-candle hover:brightness-125';
const secondaryClass = 'rounded-sm border-2 border-night bg-paper px-4 py-2 font-semibold text-ink hover:bg-white/40';

/** "the npm registry and OSV.dev", "a, b and c". */
const joinNames = (names: string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * The download button with its status, confirmation and failure messages. With unknown sections the first click asks
 * for confirmation instead of downloading. `download` is injectable so tests need no browser download.
 */
export function KitDownload({ autopsy, label, download = downloadKit, beside }: { autopsy: Autopsy; label: string; download?: Download; beside?: React.ReactNode }) {
  const [view, setView] = useState<View>('idle');
  const [fileName, setFileName] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmId = useId();
  const availability = kitAvailability(autopsy);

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
    <div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onDownloadClick} disabled={view === 'building'} className={buttonClass}>
          {label}
        </button>
        {beside}
      </div>
      <p role="status" className="mt-2 text-sm empty:hidden">
        {view === 'building' && 'Building the kit…'}
        {view === 'done' && `Downloaded ${fileName}.`}
      </p>

      {view === 'confirming' && availability.status === 'needs-confirmation' && (
        <div className="mt-3 rounded-sm border-2 border-ink p-3" role="group" aria-labelledby={confirmId}>
          <h3 id={confirmId} ref={headingRef} tabIndex={-1} className="font-display text-xl">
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
  );
}
