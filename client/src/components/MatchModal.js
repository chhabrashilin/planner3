import React from 'react';
import { useNavigate } from 'react-router-dom';
import './MatchModal.css';

function MatchModal({ matchData, onClose }) {
  const navigate = useNavigate();

  return (
    <div className="match-modal-overlay" onClick={onClose}>
      <div className="match-modal" onClick={(e) => e.stopPropagation()}>
        <div className="match-animation">
          <div className="match-hearts">💚</div>
          <h1 className="match-title">It's a Match!</h1>
          <p className="match-subtitle">
            You and {matchData.founder.name} liked each other
          </p>
          {matchData.matchScore && (
            <div className="match-score">
              Match Score: {matchData.matchScore}%
            </div>
          )}
          <div className="match-actions">
            <button
              className="match-button secondary"
              onClick={onClose}
            >
              Keep Swiping
            </button>
            <button
              className="match-button primary"
              onClick={() => {
                onClose();
                navigate('/matches');
              }}
            >
              View Matches
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MatchModal;

