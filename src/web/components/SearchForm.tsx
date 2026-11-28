import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { parseRepoRef } from '../../core/repo-ref.js';
import { guidanceFor } from '../lib/guidance.js';
import { Ghost } from './Ghost.js';

const EXAMPLE = 'github.com/owner/repo';

/** The input stays on screen on every page, so a failed autopsy never costs the user their place (Requirement 8.4). */
export function SearchForm({ initial = '', compact = false }: { initial?: string; compact?: boolean }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const id = useId();

  function submit(event: FormEvent): void {
    event.preventDefault();
    const ref = parseRepoRef(value);
    if (!ref.ok) {
      setError(ref.error);
      return;
    }
    setError(null);
    void navigate(`/r/${encodeURIComponent(ref.value.owner)}/${encodeURIComponent(ref.value.repo)}`);
  }

  return (
    <form onSubmit={submit} noValidate className="w-full" aria-label="Start an autopsy">
      <label htmlFor={id} className={compact ? 'sr-only' : 'mb-1 block text-sm font-medium text-bone'}>
        Public GitHub npm repository
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          name="repo"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder={EXAMPLE}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error === null ? undefined : `${id}-error`}
          className="min-w-0 flex-1 rounded-sm border border-mist bg-fog px-3 py-1.5 font-mono text-base text-bone placeholder:text-mist"
        />
        <button type="submit" className="rounded-sm bg-candle px-5 py-1.5 font-semibold text-night hover:brightness-110">
          Begin autopsy
        </button>
      </div>
      {error !== null && (
        <div role="alert" id={`${id}-error`} className="mt-3 flex items-start gap-3 rounded-sm border border-candle bg-fog p-3">
          {compact && <Ghost />}
          <div className="min-w-0">
            <p className="font-display text-xl text-bone">{guidanceFor('invalid_repo').headline}</p>
            <p className="mt-1 text-sm text-bone">{error}</p>
            <p className="mt-1 text-sm text-mist">
              Valid example: <code className="font-mono text-bone">{EXAMPLE}</code>
            </p>
          </div>
        </div>
      )}
    </form>
  );
}
