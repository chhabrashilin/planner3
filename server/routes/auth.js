const express = require('express');
const jwt = require('jsonwebtoken');
const Founder = require('../models/Founder');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, profile } = req.body;

    // Check if user exists
    const existingFounder = await Founder.findOne({ email });
    if (existingFounder) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Create new founder
    const founder = new Founder({
      name,
      email,
      password,
      profile: profile || {},
    });

    await founder.save();

    // Generate token
    const token = jwt.sign({ id: founder._id }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      founder: {
        id: founder._id,
        name: founder.name,
        email: founder.email,
        profile: founder.profile,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find founder
    const founder = await Founder.findOne({ email });
    if (!founder) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await founder.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate token
    const token = jwt.sign({ id: founder._id }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      founder: {
        id: founder._id,
        name: founder.name,
        email: founder.email,
        profile: founder.profile,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const founder = await Founder.findById(req.user.id).select('-password');
    res.json(founder);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Middleware to authenticate token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

module.exports = router;
module.exports.authenticateToken = authenticateToken;

