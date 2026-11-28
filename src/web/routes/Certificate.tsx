import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { INVALID_REPO_MESSAGE, parseRepoRef } from '../../core/repo-ref.js';
import type { Autopsy } from '../../core/types.js';
import { Certificate } from '../components/Certificate.js';
import { ErrorBanner } from '../components/ErrorBanner.js';
import { Layout } from '../components/Layout.js';
import { Loading } from '../components/Loading.js';
import { SearchForm } from '../components/SearchForm.js';
import { fetchAutopsy } from '../lib/api.js';
import type { ApiError } from '../lib/api.js';

type State = { status: 'loading' } | { status: 'done'; autopsy: Autopsy } | { status: 'error'; error: ApiError };

function Run({ repo, onRetry }: { repo: string; onRetry: () => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    void fetchAutopsy(repo, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.ok ? { status: 'done', autopsy: result.value } : { status: 'error', error: result.error });
    });
    return () => controller.abort();
  }, [repo]);

  if (state.status === 'loading') return <Loading repo={repo} />;
  if (state.status === 'error') return <ErrorBanner code={state.error.code} message={state.error.message} onRetry={onRetry} />;
  return <Certificate autopsy={state.autopsy} />;
}

/** `/r/:owner/:repo`: runs the autopsy when the page is opened directly (Requirement 8.1). */
export default function CertificateRoute() {
  const { owner = '', repo = '' } = useParams();
  const [attempt, setAttempt] = useState(0);
  const ref = parseRepoRef(`${owner}/${repo}`);
  const name = ref.ok ? `${ref.value.owner}/${ref.value.repo}` : `${owner}/${repo}`;

  useEffect(() => {
    document.title = `${name} · Séance`;
    return () => {
      document.title = 'Séance';
    };
  }, [name]);

  return (
    <Layout>
      <div className="max-w-3xl py-1">
        <SearchForm key={name} initial={name} compact />
      </div>
      <div className="mt-2">
        {ref.ok ? (
          // Keyed by repository and attempt so a retry or a new repository starts from a clean loading state.
          <Run key={`${name}:${attempt}`} repo={name} onRetry={() => setAttempt((n) => n + 1)} />
        ) : (
          <ErrorBanner code="invalid_repo" message={INVALID_REPO_MESSAGE} />
        )}
      </div>
    </Layout>
  );
}
