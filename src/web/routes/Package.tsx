import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { INVALID_NPM_MESSAGE, npmPackageUrl, parseNpmName } from '../../core/project-input.js';
import { AutopsyRun } from '../components/AutopsyRun.js';
import { ErrorBanner } from '../components/ErrorBanner.js';
import { Layout } from '../components/Layout.js';
import { SearchForm } from '../components/SearchForm.js';

/**
 * `/p?name=<encoded npm name>`: one API call resolves the package to its repository and renders that repository's
 * certificate here. The browser never calls the registry, and there is no redirect that would run the autopsy twice.
 */
export default function PackageRoute() {
  const [params] = useSearchParams();
  const raw = params.get('name') ?? '';
  const [attempt, setAttempt] = useState(0);
  const parsed = parseNpmName(raw);

  useEffect(() => {
    document.title = `${raw} · Séance`;
    return () => {
      document.title = 'Séance';
    };
  }, [raw]);

  return (
    <Layout>
      <div className="max-w-3xl py-1">
        <SearchForm key={raw} initial={raw} compact />
      </div>
      <div className="mt-2">
        {parsed.ok ? (
          <AutopsyRun key={`${parsed.value}:${attempt}`} query={npmPackageUrl(parsed.value)} label={parsed.value} subject={`npm · ${parsed.value}`} onRetry={() => setAttempt((n) => n + 1)} />
        ) : (
          <ErrorBanner code="invalid_npm" message={INVALID_NPM_MESSAGE} />
        )}
      </div>
    </Layout>
  );
}
