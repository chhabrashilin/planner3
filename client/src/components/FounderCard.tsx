import type { PublicFounder } from '../../../shared/contracts.js';
export function FounderCard({
  founder,
  score,
}: {
  founder: PublicFounder;
  score?: number;
}) {
  const p = founder.profile;
  return (
    <article className="founder-card">
      <header className="founder-heading">
        <div className="avatar" aria-hidden="true">
          {founder.name
            .split(' ')
            .map((s) => s[0])
            .slice(0, 2)
            .join('')}
        </div>
        <div>
          <p className="eyebrow">{p.companyName || 'INDEPENDENT FOUNDER'}</p>
          <h2>{founder.name}</h2>
          <p className="muted">
            {[p.location.city, p.location.country].filter(Boolean).join(', ') ||
              'Location not shared'}
          </p>
        </div>
        {score !== undefined && (
          <div className="score">
            <strong>{score}</strong>
            <span>compatibility / 100</span>
          </div>
        )}
      </header>
      <div className="founder-body">
        <h3>{p.tagline || 'Build something meaningful.'}</h3>
        <p className="description">
          {p.description || 'This founder is still completing their story.'}
        </p>
        <div className="tags">
          <span>{p.stage}</span>
          {p.industry.map((v) => (
            <span key={v}>{v}</span>
          ))}
        </div>
        <dl>
          <div>
            <dt>What I bring</dt>
            <dd>{p.skills.join(' · ') || 'Not specified yet'}</dd>
          </div>
          <div>
            <dt>Looking for</dt>
            <dd>{p.lookingFor.join(' · ') || 'Open to conversations'}</dd>
          </div>
        </dl>
        {(p.website || p.linkedin) && (
          <div className="links">
            {p.website && (
              <a href={p.website} target="_blank" rel="noopener noreferrer">
                Company website ↗
              </a>
            )}
            {p.linkedin && (
              <a href={p.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn ↗
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
