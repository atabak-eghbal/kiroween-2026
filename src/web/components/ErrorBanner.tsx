import { guidanceFor, isRetryable } from '../lib/guidance.js';
import { Ghost } from './Ghost.js';

/**
 * Mischief that guides: a playful headline, the plain sentence from the API, then the next step. The ghost points at
 * the input above (which stays on screen) and sits beside the text, never over data.
 */
export function ErrorBanner({ code, message, onRetry }: { code: string; message: string; onRetry?: () => void }) {
  const { headline, action } = guidanceFor(code);
  return (
    <section role="alert" className="flex items-start gap-4 rounded-sm border border-candle bg-fog p-4 text-bone sm:p-5">
      <Ghost />
      <div className="min-w-0">
        <h2 className="font-display text-2xl text-bone">{headline}</h2>
        <p className="mt-1">{message}</p>
        <p className="mt-1 text-mist">{action}</p>
        {onRetry !== undefined && isRetryable(code) && (
          <button type="button" onClick={onRetry} className="mt-3 rounded-sm bg-candle px-4 py-2 font-semibold text-night hover:brightness-110">
            Try again
          </button>
        )}
      </div>
    </section>
  );
}
