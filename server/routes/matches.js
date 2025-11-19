const express = require('express');
const Founder = require('../models/Founder');
const { authenticateToken } = require('./auth');
const { calculateMatchScore } = require('../utils/matchingAlgorithm');

const router = express.Router();

// Swipe right (like)
router.post('/like/:id', authenticateToken, async (req, res) => {
  try {
    const currentFounder = await Founder.findById(req.user.id);
    const likedFounder = await Founder.findById(req.params.id);

    if (!currentFounder || !likedFounder) {
      return res.status(404).json({ error: 'Founder not found' });
    }

    // Add to likes if not already there
    if (!currentFounder.likes.includes(req.params.id)) {
      currentFounder.likes.push(req.params.id);
      await currentFounder.save();
    }

    // Check if it's a match (they also liked us)
    const isMatch = likedFounder.likes.includes(req.user.id);
    let matchData = null;

    if (isMatch) {
      // It's a match!
      const matchScore = calculateMatchScore(currentFounder, likedFounder);

      // Add to matches for both founders
      if (!currentFounder.matches.some(m => m.founder.toString() === req.params.id)) {
        currentFounder.matches.push({
          founder: req.params.id,
          matchedAt: new Date(),
        });
      }

      if (!likedFounder.matches.some(m => m.founder.toString() === req.user.id)) {
        likedFounder.matches.push({
          founder: req.user.id,
          matchedAt: new Date(),
        });
      }

      await currentFounder.save();
      await likedFounder.save();

      matchData = {
        isMatch: true,
        matchScore,
        founder: {
          id: likedFounder._id,
          name: likedFounder.name,
          profile: likedFounder.profile,
        },
      };
    }

    res.json({
      isMatch: isMatch,
      matchData,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Swipe left (dislike)
router.post('/dislike/:id', authenticateToken, async (req, res) => {
  try {
    const currentFounder = await Founder.findById(req.user.id);

    if (!currentFounder) {
      return res.status(404).json({ error: 'Founder not found' });
    }

    // Add to dislikes if not already there
    if (!currentFounder.dislikes.includes(req.params.id)) {
      currentFounder.dislikes.push(req.params.id);
      await currentFounder.save();
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all matches
router.get('/', authenticateToken, async (req, res) => {
  try {
    const founder = await Founder.findById(req.user.id).populate('matches.founder', 'name email profile');
    
    if (!founder) {
      return res.status(404).json({ error: 'Founder not found' });
    }

    res.json(founder.matches);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

