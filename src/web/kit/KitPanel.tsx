import { planTasks } from '../../core/kit/plan.js';
import type { Autopsy } from '../../core/types.js';
import { Ghost } from '../components/Ghost.js';
import { pluralize } from '../lib/format.js';
import { KitDownload } from './KitDownload.js';
import type { Download } from './KitDownload.js';

/**
 * The "How to use it with Kiro" panel below the findings (Requirements 7 to 9). The download itself lives in
 * `KitDownload`, which the certificate summary also uses.
 */
export function KitPanel({ autopsy, download }: { autopsy: Autopsy; download?: Download }) {
  const taskCount = planTasks(autopsy).length;

  return (
    <section aria-labelledby="kit-title" className="mt-10 border-t border-ink/30 pt-4">
      <h2 id="kit-title" className="font-display text-2xl">
        The revival kit
      </h2>
      <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <KitDownload autopsy={autopsy} label="Download revival kit" beside={<Ghost className="hidden sm:block" />} {...(download ? { download } : {})} />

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
          <p className="mt-2 text-sm">Work in an isolated checkout or container without credentials, and read the package&apos;s install scripts before the first install.</p>
        </div>
      </div>
    </section>
  );
}
