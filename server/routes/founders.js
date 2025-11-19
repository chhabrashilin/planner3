const express = require('express');
const Founder = require('../models/Founder');
const { authenticateToken } = require('./auth');
const { filterFounders, rankFounders } = require('../utils/matchingAlgorithm');

const router = express.Router();

// Get potential matches (swipeable founders)
router.get('/discover', authenticateToken, async (req, res) => {
  try {
    const currentFounder = await Founder.findById(req.user.id);
    if (!currentFounder) {
      return res.status(404).json({ error: 'Founder not found' });
    }

    // Get all founders
    const allFounders = await Founder.find().select('-password');

    // Filter and rank
    const filtered = filterFounders(currentFounder, allFounders);
    const ranked = rankFounders(currentFounder, filtered);

    // Return top 20 matches
    res.json(ranked.slice(0, 20));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get founder by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const founder = await Founder.findById(req.params.id).select('-password');
    if (!founder) {
      return res.status(404).json({ error: 'Founder not found' });
    }
    res.json(founder);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const founder = await Founder.findById(req.user.id);
    if (!founder) {
      return res.status(404).json({ error: 'Founder not found' });
    }

    // Update profile fields
    if (req.body.profile) {
      founder.profile = { ...founder.profile, ...req.body.profile };
    }

    if (req.body.preferences) {
      founder.preferences = { ...founder.preferences, ...req.body.preferences };
    }

    await founder.save();

    res.json({
      id: founder._id,
      name: founder.name,
      email: founder.email,
      profile: founder.profile,
      preferences: founder.preferences,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

