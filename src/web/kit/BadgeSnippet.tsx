import { useRef, useState } from 'react';
import { badgeMarkdown } from '../../core/badge.js';
import type { Autopsy } from '../../core/types.js';

type Copy = 'idle' | 'copied' | 'blocked';

/**
 * The README badge snippet with a Copy button (Requirement 11). The preview comes from `/api/badge`, which runs a new
 * autopsy, so a recorded certificate shows the snippet only and the page stays free of network calls.
 */
export function BadgeSnippet({ autopsy, recorded = false, origin = window.location.origin }: { autopsy: Autopsy; recorded?: boolean; origin?: string }) {
  const { owner, name } = autopsy.repo;
  const snippet = badgeMarkdown(origin, owner, name);
  const previewUrl = `/api/badge?repo=${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const [copy, setCopy] = useState<Copy>('idle');
  const field = useRef<HTMLTextAreaElement>(null);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopy('copied');
    } catch {
      // Clipboard blocked: leave the text selected so Ctrl+C works.
      field.current?.focus();
      field.current?.select();
      setCopy('blocked');
    }
  }

  return (
    <section aria-labelledby="badge-title" className="mt-10 border-t border-ink/30 pt-4">
      <h2 id="badge-title" className="font-display text-2xl">
        Badge for your README
      </h2>
      <p className="mt-1 text-sm text-ink-soft">Paste this Markdown into a README. The badge updates daily.</p>
      <label htmlFor="badge-snippet" className="sr-only">
        Markdown snippet for the revivability badge
      </label>
      <textarea
        id="badge-snippet"
        ref={field}
        readOnly
        rows={3}
        value={snippet}
        onFocus={(e) => e.currentTarget.select()}
        className="mt-2 block w-full rounded-sm border border-ink/40 bg-white/50 p-2 font-mono text-[0.8125rem]"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void onCopy()} className="rounded-sm border-2 border-night bg-night px-4 py-1.5 font-semibold text-candle hover:brightness-125">
          Copy
        </button>
        <p role="status" className="text-sm">
          {copy === 'copied' && 'Copied'}
          {copy === 'blocked' && 'Your browser blocked copying. Press Ctrl+C to copy the selected text.'}
        </p>
      </div>
      <div className="mt-3">
        {recorded ? (
          <p className="text-sm text-ink-soft">This is a recorded autopsy, so the badge preview is not loaded.</p>
        ) : (
          <img src={previewUrl} alt={`Séance revivability badge for ${owner}/${name}`} height={20} className="h-5" />
        )}
      </div>
    </section>
  );
}
