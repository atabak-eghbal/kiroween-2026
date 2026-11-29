import { guidanceFor, isEditable, isRetryable } from '../lib/guidance.js';
import { Ghost } from './Ghost.js';

function focusField(): void {
  const field = document.querySelector<HTMLInputElement>('input[name="repo"]');
  field?.focus();
  field?.select();
}

/**
 * Mischief that guides: a playful headline, the plain sentence from the API, then the next step. The ghost points at
 * the input above (which stays on screen) and sits beside the text, never over data. `subject` names what was
 * classified (`GitHub · owner/repo`, `npm · name`) once classification succeeded.
 */
export function ErrorBanner({ code, message, onRetry, subject }: { code: string; message: string; onRetry?: () => void; subject?: string }) {
  const { headline, action } = guidanceFor(code);
  return (
    <section role="alert" className="flex items-start gap-4 rounded-sm border border-candle bg-fog p-4 text-bone sm:p-5">
      <Ghost />
      <div className="min-w-0">
        {subject !== undefined && <p className="font-mono text-sm text-mist">{subject}</p>}
        <h2 className="font-display text-2xl text-bone">{headline}</h2>
        <p className="mt-1">{message}</p>
        <p className="mt-1 text-mist">{action}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {onRetry !== undefined && isRetryable(code) && (
            <button type="button" onClick={onRetry} className="rounded-sm bg-candle px-4 py-2 font-semibold text-night hover:brightness-110">
              Try again
            </button>
          )}
          {isEditable(code) && (
            <button type="button" onClick={focusField} className="rounded-sm border border-candle px-4 py-2 font-semibold text-bone hover:brightness-110">
              Edit the field
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
