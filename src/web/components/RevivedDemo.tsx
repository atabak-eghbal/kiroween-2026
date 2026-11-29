import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { nodeMajor } from '../lib/format.js';
import { RESURRECTIONS } from '../resurrections.js';
import type { Resurrection } from '../resurrections.js';
import { BODY_MAX, LAYOUT_TEMPLATE, PAGE_TEMPLATE, REVIVED_COMMIT, TITLE_MAX, renderDemo } from '../revived/demo.js';

const linkClass = 'text-candle underline underline-offset-2 hover:text-bone';
const fieldClass = 'mt-1 w-full rounded-sm border border-mist bg-night px-3 py-2 text-bone';
const DEMO_REPO = 'shannonmoeller/handlebars-layouts';

/**
 * Runs the revived fork in the page: the layout and page templates go through its `extend` and `content` helpers on
 * every keystroke, and the HTML lands in an iframe whose sandbox grants nothing, so even a rendering mistake cannot run script.
 */
export function RevivedDemo({ items = RESURRECTIONS }: { items?: Resurrection[] }) {
  const r = items.find((i) => i.repo === DEMO_REPO);
  const [title, setTitle] = useState('Hello from the revived library');
  const [body, setBody] = useState('This page was assembled in your browser by handlebars-layouts.');
  const ids = { title: useId(), body: useId() };
  const html = useMemo(() => renderDemo({ title, body }), [title, body]);
  if (r === undefined) return null;
  return (
    <section id="try-revived" aria-labelledby="try-revived-title" className="mt-12 scroll-mt-6">
      <h2 id="try-revived-title" className="font-display text-2xl">
        Try the revived library
      </h2>
      <p className="mt-1 text-mist">
        Running handlebars-layouts from the revived fork (commit <span className="font-mono">{REVIVED_COMMIT}</span>) in your browser.
      </p>
      <p className="mt-1 max-w-3xl text-sm text-mist">
        This runs the revived code, not the original. The original crashed on install on Node {nodeMajor(r.before.node)} (npm install exit code{' '}
        <span className="font-mono">{r.before.install.exitCode}</span>, <span className="font-mono">{r.before.test.error}</span>).
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-sm border border-ecto bg-fog p-4">
          <label htmlFor={ids.title} className="block text-sm text-mist">
            Page title
          </label>
          <input id={ids.title} type="text" value={title} maxLength={TITLE_MAX} autoComplete="off" onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
          <label htmlFor={ids.body} className="mt-3 block text-sm text-mist">
            Body
          </label>
          <textarea id={ids.body} rows={3} value={body} maxLength={BODY_MAX} onChange={(e) => setBody(e.target.value)} className={fieldClass} />
          <p className="mt-1 text-xs text-mist">
            Plain text only; markup is escaped. Up to {TITLE_MAX} and {BODY_MAX} characters.
          </p>
          <h3 className="mt-4 text-sm text-mist">Page template</h3>
          <pre tabIndex={0} aria-label="Page template" className="mt-1 overflow-x-auto bg-night p-3 font-mono text-xs text-bone">
            {PAGE_TEMPLATE}
          </pre>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-candle">Layout template</summary>
            <pre tabIndex={0} aria-label="Layout template" className="mt-1 max-h-64 overflow-auto bg-night p-3 font-mono text-xs text-bone">
              {LAYOUT_TEMPLATE}
            </pre>
          </details>
        </div>
        <div className="min-w-0 rounded-sm border border-ecto bg-fog p-4">
          <p className="text-sm text-mist">Rendered HTML</p>
          <iframe title="Rendered output of the revived handlebars-layouts" sandbox="" srcDoc={html} className="mt-1 h-64 w-full rounded-sm border border-mist bg-paper" />
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <a href={r.after.fork} className={linkClass}>
          Revived fork
        </a>
        <a href={r.after.ciRun.url} className={linkClass}>
          Green CI run ({r.after.ciRun.conclusion})
        </a>
        <Link to={`/?autopsy=${r.key}`} state={{ scrollToRecorded: true }} className={linkClass}>
          Open recorded autopsy
        </Link>
      </p>
    </section>
  );
}
