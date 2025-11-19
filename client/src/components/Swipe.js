import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import SwipeCard from './SwipeCard';
import MatchModal from './MatchModal';
import './Swipe.css';

function Swipe() {
  const [founders, setFounders] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [matchModal, setMatchModal] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchFounders();
  }, []);

  const fetchFounders = async () => {
    try {
      const response = await axios.get('/api/founders/discover');
      setFounders(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching founders:', error);
      setLoading(false);
    }
  };

  const handleSwipe = async (direction) => {
    if (currentIndex >= founders.length) {
      // No more founders
      return;
    }

    const currentFounder = founders[currentIndex];

    if (direction === 'right') {
      // Like
      try {
        const response = await axios.post(`/api/matches/like/${currentFounder._id}`);
        if (response.data.isMatch) {
          setMatchModal(response.data.matchData);
        }
      } catch (error) {
        console.error('Error liking founder:', error);
      }
    } else {
      // Dislike
      try {
        await axios.post(`/api/matches/dislike/${currentFounder._id}`);
      } catch (error) {
        console.error('Error disliking founder:', error);
      }
    }

    setCurrentIndex(prev => prev + 1);
  };

  const closeMatchModal = () => {
    setMatchModal(null);
  };

  if (loading) {
    return (
      <div className="swipe-container">
        <div className="loading">Loading founders...</div>
      </div>
    );
  }

  if (currentIndex >= founders.length) {
    return (
      <div className="swipe-container">
        <div className="no-more-founders">
          <h2>No more founders to discover!</h2>
          <p>Check back later for new matches</p>
          <button onClick={() => navigate('/matches')} className="view-matches-btn">
            View Your Matches
          </button>
        </div>
      </div>
    );
  }

  const currentFounder = founders[currentIndex];
  const nextFounder = founders[currentIndex + 1];

  return (
    <div className="swipe-container">
      <div className="swipe-header">
        <h1 className="app-title">FounderMatch</h1>
        <div className="header-actions">
          <button onClick={() => navigate('/matches')} className="icon-button">
            💬
          </button>
          <button onClick={() => navigate('/profile')} className="icon-button">
            👤
          </button>
        </div>
      </div>

      <div className="cards-container">
        {currentFounder && (
          <SwipeCard
            key={currentFounder._id}
            founder={currentFounder}
            onSwipe={handleSwipe}
            isActive={true}
          />
        )}
        {nextFounder && (
          <SwipeCard
            key={nextFounder._id}
            founder={nextFounder}
            onSwipe={handleSwipe}
            isActive={false}
          />
        )}
      </div>

      <div className="swipe-actions">
        <button
          className="swipe-button dislike-button"
          onClick={() => handleSwipe('left')}
        >
          ✕
        </button>
        <button
          className="swipe-button like-button"
          onClick={() => handleSwipe('right')}
        >
          ♥
        </button>
      </div>

      {matchModal && (
        <MatchModal matchData={matchModal} onClose={closeMatchModal} />
      )}
    </div>
  );
}

export default Swipe;

