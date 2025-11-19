const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const founderSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: true,
  },
  profile: {
    companyName: String,
    tagline: String,
    description: String,
    industry: [String],
    stage: {
      type: String,
      enum: ['idea', 'pre-seed', 'seed', 'series-a', 'series-b', 'series-c', 'growth'],
    },
    location: {
      city: String,
      country: String,
    },
    skills: [String],
    lookingFor: [String], // e.g., ['co-founder', 'mentor', 'investor', 'advisor']
    website: String,
    linkedin: String,
    twitter: String,
    profileImage: String,
  },
  preferences: {
    minStage: String,
    maxStage: String,
    industries: [String],
    maxDistance: Number, // in km
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Founder',
  }],
  dislikes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Founder',
  }],
  matches: [{
    founder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Founder',
    },
    matchedAt: {
      type: Date,
      default: Date.now,
    },
  }],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Hash password before saving
founderSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Compare password method
founderSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('Founder', founderSchema);

