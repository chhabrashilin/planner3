import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Candidate, Page } from '../../../shared/contracts.js';
import { stages } from '../../../shared/constants.js';
import { api, errorMessage } from '../api.js';
import { FounderCard } from '../components/FounderCard.js';
import { useAuth } from '../auth.js';
export function DiscoverPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const [page, setPage] = useState<Page<Candidate>>({
    items: [],
    nextCursor: null,
  });
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [attempt, setAttempt] = useState(0);
  const inFlight = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setPage({ items: [], nextCursor: null });
    setError('');
    api<Page<Candidate>>('/founders/discover?' + query, {
      signal: controller.signal,
    })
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
  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget),
      next = new URLSearchParams();
    for (const key of ['industry', 'stage']) {
      const value = String(data.get(key) || '')
        .trim()
        .toLowerCase();
      if (value) next.set(key, value);
    }
    setParams(next);
    setNotice('');
  }
  async function decide(decision: 'like' | 'pass') {
    if (loading || inFlight.current || !page.items[0]) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    const founder = page.items[0];
    try {
      const result = await api<{ matched: boolean }>(
        '/decisions/' + founder.id,
        { method: 'POST', body: JSON.stringify({ decision }) },
      );
      setPage((p) => ({
        ...p,
        items: p.items.filter((f) => f.id !== founder.id),
      }));
      setNotice(
        result.matched
          ? 'You and ' +
              founder.name +
              ' matched! Find their contact in Matches.'
          : decision === 'like'
            ? 'Interest saved. We will show a match if they like you too.'
            : 'Passed. Your decision is private.',
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const founder = page.items[0];
  return (
    <>
      <section className="page-heading">
        <p className="eyebrow">YOUR NEXT COLLABORATOR</p>
        <h1>Meet the people behind the ideas.</h1>
        <p>
          Explore shared interests. Find complementary strengths. Start with a
          little curiosity.
        </p>
      </section>
      <div className="discovery-layout">
        <aside className="sidebar">
          <h2>Refine your discovery</h2>
          <form onSubmit={filter} key={query}>
            <label>
              Industry
              <input
                name="industry"
                defaultValue={params.get('industry') || ''}
                placeholder="e.g. saas"
                maxLength={50}
              />
            </label>
            <label>
              Startup stage
              <select name="stage" defaultValue={params.get('stage') || ''}>
                <option value="">All stages</option>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button className="secondary" disabled={busy}>
              Apply filters
            </button>
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => setParams({})}
            >
              Clear filters
            </button>
          </form>
          <div className="aside-note">
            <h3>A connection takes two.</h3>
            <p>
              Like a profile to express interest. Your email is shared only when
              the interest is mutual.
            </p>
            <p className="small">
              Compatibility is a rules-based guide using industry, stage,
              skills, location and goals. Profiles are ranked within each batch,
              not across the whole community.
            </p>
          </div>
        </aside>
        <section aria-label="Founder discovery">
          {!user?.profile.skills.length && (
            <p className="notice">
              A little more about you helps.{' '}
              <Link to="/profile">Complete your profile</Link>.
            </p>
          )}
          {notice && (
            <p className="notice success" role="status">
              {notice} <Link to="/matches">View matches</Link>
            </p>
          )}
          {error && (
            <div className="notice error" role="alert">
              {error}{' '}
              {!busy && (
                <button
                  className="quiet"
                  onClick={() => setAttempt((v) => v + 1)}
                >
                  Reload profiles
                </button>
              )}
            </div>
          )}
          {loading ? (
            <div className="empty-state" role="status">
              Finding founders…
            </div>
          ) : founder ? (
            <>
              <FounderCard founder={founder} score={founder.score} />
              <div className="decision-bar">
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void decide('pass')}
                >
                  Pass for now
                </button>
                <p className="small">{page.items.length} in this batch</p>
                <button disabled={busy} onClick={() => void decide('like')}>
                  {busy ? 'Saving…' : 'Interested'}
                </button>
              </div>
            </>
          ) : (
            !error && (
              <div className="empty-state" role="status">
                <h2>
                  {page.nextCursor
                    ? 'Ready to meet more founders?'
                    : 'You are all caught up.'}
                </h2>
                <p>
                  {page.nextCursor
                    ? 'Continue to the next batch of profiles.'
                    : 'Try different filters or come back as the community grows.'}
                </p>
                <button
                  onClick={() => {
                    if (page.nextCursor) {
                      const next = new URLSearchParams(params);
                      next.set('after', page.nextCursor);
                      setParams(next);
                    } else setAttempt((v) => v + 1);
                  }}
                >
                  {page.nextCursor ? 'Next profiles' : 'Check again'}
                </button>
              </div>
            )
          )}
        </section>
      </div>
    </>
  );
}
