import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Match, Page } from '../../../shared/contracts.js';
import { api, errorMessage } from '../api.js';
import { FounderCard } from '../components/FounderCard.js';
export function MatchesPage() {
  const [params, setParams] = useSearchParams(),
    query = params.toString();
  const [page, setPage] = useState<Page<Match>>({
    items: [],
    nextCursor: null,
  });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api<Page<Match>>('/matches?' + query, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setPage(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, attempt]);
  return (
    <>
      <section className="page-heading">
        <p className="eyebrow">MUTUAL INTEREST. REAL POSSIBILITIES.</p>
        <h1>Start a conversation.</h1>
        <p>
          You both saw potential. Reach out, share an idea, and see where it
          goes.
        </p>
      </section>
      <div className="page-tools">
        <button
          className="secondary"
          onClick={() => setAttempt((v) => v + 1)}
          disabled={loading}
        >
          Refresh matches
        </button>
        {params.has('after') && (
          <button className="quiet" onClick={() => setParams({})}>
            First page
          </button>
        )}
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading your matches…</p>
      ) : (
        !error &&
        (page.items.length ? (
          <div className="match-grid">
            {page.items.map((match) => (
              <section key={match.id}>
                <FounderCard founder={match.founder} />
                <div className="match-contact">
                  <span className="small">
                    Matched {new Date(match.matchedAt).toLocaleDateString()}
                  </span>
                  <a
                    className="button"
                    href={'mailto:' + encodeURIComponent(match.founder.email)}
                  >
                    Email {match.founder.name.split(' ')[0]}
                  </a>
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>No mutual matches yet.</h2>
            <p>
              When you and another founder both express interest, you will find
              them here.
            </p>
            <Link className="button" to="/discover">
              Discover founders
            </Link>
          </div>
        ))
      )}
      {!loading && !error && page.nextCursor && (
        <button
          className="secondary"
          onClick={() => setParams({ after: page.nextCursor! })}
        >
          Next matches
        </button>
      )}
    </>
  );
}
