import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { INVALID_INPUT_MESSAGE } from '../../core/project-input.js';
import { parseRepoRef, repoKey } from '../../core/repo-ref.js';
import { AutopsyRun } from '../components/AutopsyRun.js';
import { ErrorBanner } from '../components/ErrorBanner.js';
import { Layout } from '../components/Layout.js';
import { SearchForm } from '../components/SearchForm.js';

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
          <AutopsyRun key={`${name}:${attempt}`} query={repoKey(ref.value)} label={name} subject={`GitHub · ${name}`} onRetry={() => setAttempt((n) => n + 1)} />
        ) : (
          <ErrorBanner code="invalid_repo" message={INVALID_INPUT_MESSAGE} />
        )}
      </div>
    </Layout>
  );
}
