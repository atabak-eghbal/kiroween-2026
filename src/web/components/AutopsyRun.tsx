import { useEffect, useState } from 'react';
import type { Autopsy } from '../../core/types.js';
import { fetchAutopsy } from '../lib/api.js';
import type { ApiError } from '../lib/api.js';
import { Certificate } from './Certificate.js';
import { ErrorBanner } from './ErrorBanner.js';
import { Loading } from './Loading.js';

type State = { status: 'loading' } | { status: 'done'; autopsy: Autopsy } | { status: 'error'; error: ApiError };

/**
 * One same-origin autopsy request per mount. The parent keys it by project and attempt, so a retry or a new project
 * starts clean, and the cleanup aborts a stale request.
 */
export function AutopsyRun({ query, label, subject, onRetry }: { query: string; label: string; subject: string; onRetry: () => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    void fetchAutopsy(query, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.ok ? { status: 'done', autopsy: result.value } : { status: 'error', error: result.error });
    });
    return () => controller.abort();
  }, [query]);

  if (state.status === 'loading') return <Loading repo={label} />;
  if (state.status === 'error') return <ErrorBanner code={state.error.code} message={state.error.message} subject={subject} onRetry={onRetry} />;
  return <Certificate autopsy={state.autopsy} />;
}
