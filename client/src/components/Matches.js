import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './Matches.css';

function Matches() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMatches();
  }, []);

  const fetchMatches = async () => {
    try {
      const response = await axios.get('/api/matches');
      setMatches(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching matches:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="matches-container">
        <div className="loading">Loading matches...</div>
      </div>
    );
  }

  return (
    <div className="matches-container">
      <div className="matches-header">
        <button onClick={() => navigate('/swipe')} className="back-button">
          ← Back
        </button>
        <h1 className="matches-title">Your Matches</h1>
        <button onClick={() => navigate('/profile')} className="icon-button">
          👤
        </button>
      </div>

      {matches.length === 0 ? (
        <div className="no-matches">
          <div className="no-matches-icon">💔</div>
          <h2>No matches yet</h2>
          <p>Start swiping to find your co-founder!</p>
          <button onClick={() => navigate('/swipe')} className="start-swiping-btn">
            Start Swiping
          </button>
        </div>
      ) : (
        <div className="matches-list">
          {matches.map((match, index) => (
            <div key={index} className="match-card">
              <div className="match-card-header">
                <div className="match-avatar">
                  {match.founder.profile?.profileImage ? (
                    <img src={match.founder.profile.profileImage} alt={match.founder.name} />
                  ) : (
                    <span>{match.founder.name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="match-info">
                  <h3 className="match-name">{match.founder.name}</h3>
                  {match.founder.profile?.companyName && (
                    <p className="match-company">{match.founder.profile.companyName}</p>
                  )}
                  {match.founder.profile?.tagline && (
                    <p className="match-tagline">{match.founder.profile.tagline}</p>
                  )}
                </div>
              </div>
              <div className="match-details">
                {match.founder.profile?.description && (
                  <p className="match-description">{match.founder.profile.description}</p>
                )}
                <div className="match-tags">
                  {match.founder.profile?.stage && (
                    <span className="tag tag-stage">{match.founder.profile.stage}</span>
                  )}
                  {match.founder.profile?.industry?.slice(0, 2).map((ind, i) => (
                    <span key={i} className="tag tag-industry">{ind}</span>
                  ))}
                </div>
                {match.founder.profile?.location?.city && (
                  <p className="match-location">
                    📍 {match.founder.profile.location.city}
                    {match.founder.profile.location.country && 
                      `, ${match.founder.profile.location.country}`}
                  </p>
                )}
              </div>
              <div className="match-footer">
                <span className="match-date">
                  Matched {new Date(match.matchedAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Matches;

