/**
 * ML-based matching algorithm for startup founders
 * Uses weighted scoring based on multiple factors
 */

function calculateMatchScore(founder1, founder2) {
  let score = 0;
  const weights = {
    industry: 0.25,
    stage: 0.20,
    skills: 0.20,
    location: 0.15,
    lookingFor: 0.20,
  };

  // Industry match (higher score for complementary industries)
  const industryScore = calculateIndustryScore(founder1.profile.industry, founder2.profile.industry);
  score += industryScore * weights.industry;

  // Stage compatibility (founders at similar stages match better)
  const stageScore = calculateStageScore(founder1.profile.stage, founder2.profile.stage);
  score += stageScore * weights.stage;

  // Skills complementarity (complementary skills score higher)
  const skillsScore = calculateSkillsScore(founder1.profile.skills, founder2.profile.skills);
  score += skillsScore * weights.skills;

  // Location proximity (closer = better, but not required)
  const locationScore = calculateLocationScore(founder1.profile.location, founder2.profile.location);
  score += locationScore * weights.location;

  // Looking for compatibility
  const lookingForScore = calculateLookingForScore(founder1.profile.lookingFor, founder2.profile.lookingFor);
  score += lookingForScore * weights.lookingFor;

  return Math.min(100, Math.round(score * 100));
}

function calculateIndustryScore(industries1, industries2) {
  if (!industries1 || !industries2 || industries1.length === 0 || industries2.length === 0) {
    return 0.5; // Neutral score if no industries specified
  }

  // Check for exact matches
  const commonIndustries = industries1.filter(ind => industries2.includes(ind));
  if (commonIndustries.length > 0) {
    return 0.9; // High score for same industry
  }

  // Complementary industries (tech + healthcare, fintech + security, etc.)
  const complementaryPairs = [
    ['technology', 'healthcare'],
    ['fintech', 'security'],
    ['e-commerce', 'logistics'],
    ['saas', 'enterprise'],
    ['ai', 'data'],
  ];

  for (const pair of complementaryPairs) {
    if ((industries1.includes(pair[0]) && industries2.includes(pair[1])) ||
        (industries1.includes(pair[1]) && industries2.includes(pair[0]))) {
      return 0.8;
    }
  }

  return 0.4; // Lower score for unrelated industries
}

function calculateStageScore(stage1, stage2) {
  if (!stage1 || !stage2) return 0.5;

  const stages = ['idea', 'pre-seed', 'seed', 'series-a', 'series-b', 'series-c', 'growth'];
  const index1 = stages.indexOf(stage1);
  const index2 = stages.indexOf(stage2);

  if (index1 === -1 || index2 === -1) return 0.5;

  const diff = Math.abs(index1 - index2);
  
  // Same stage = perfect match
  if (diff === 0) return 1.0;
  // One stage apart = very good
  if (diff === 1) return 0.85;
  // Two stages apart = good
  if (diff === 2) return 0.65;
  // Three stages apart = moderate
  if (diff === 3) return 0.45;
  // More than three = lower
  return 0.3;
}

function calculateSkillsScore(skills1, skills2) {
  if (!skills1 || !skills2 || skills1.length === 0 || skills2.length === 0) {
    return 0.5;
  }

  // Complementary skills score higher than duplicate skills
  const commonSkills = skills1.filter(skill => skills2.includes(skill));
  const uniqueSkills1 = skills1.filter(skill => !skills2.includes(skill));
  const uniqueSkills2 = skills2.filter(skill => !skills1.includes(skill));

  // Some overlap is good, but too much overlap is less valuable
  const overlapRatio = commonSkills.length / Math.max(skills1.length, skills2.length);
  
  // Ideal: 30-50% overlap with complementary skills
  if (overlapRatio >= 0.3 && overlapRatio <= 0.5 && uniqueSkills1.length > 0 && uniqueSkills2.length > 0) {
    return 0.9;
  }
  
  // High overlap (similar skills) = moderate score
  if (overlapRatio > 0.5) {
    return 0.6;
  }
  
  // Low overlap with complementary skills = good
  if (uniqueSkills1.length > 0 && uniqueSkills2.length > 0) {
    return 0.75;
  }

  return 0.5;
}

function calculateLocationScore(location1, location2) {
  if (!location1 || !location2) return 0.5;
  if (!location1.city || !location2.city) return 0.5;

  // Same city = perfect
  if (location1.city === location2.city && location1.country === location2.country) {
    return 1.0;
  }

  // Same country = good
  if (location1.country === location2.country) {
    return 0.7;
  }

  // Different countries = lower but still acceptable
  return 0.4;
}

function calculateLookingForScore(lookingFor1, lookingFor2) {
  if (!lookingFor1 || !lookingFor2 || lookingFor1.length === 0 || lookingFor2.length === 0) {
    return 0.5;
  }

  // Check if they're looking for each other
  // e.g., one looking for "co-founder" and other looking for "co-founder"
  const commonLookingFor = lookingFor1.filter(item => lookingFor2.includes(item));
  
  if (commonLookingFor.length > 0) {
    return 0.95; // Perfect match if both looking for same thing
  }

  // Complementary: one looking for mentor, other looking to mentor
  const complementaryPairs = [
    ['mentor', 'mentee'],
    ['investor', 'founder'],
    ['advisor', 'founder'],
  ];

  for (const pair of complementaryPairs) {
    if ((lookingFor1.includes(pair[0]) && lookingFor2.includes(pair[1])) ||
        (lookingFor1.includes(pair[1]) && lookingFor2.includes(pair[0]))) {
      return 0.8;
    }
  }

  return 0.4;
}

function filterFounders(currentFounder, allFounders) {
  return allFounders.filter(founder => {
    // Don't show self
    if (founder._id.toString() === currentFounder._id.toString()) {
      return false;
    }

    // Don't show already liked/disliked
    if (currentFounder.likes.includes(founder._id) || 
        currentFounder.dislikes.includes(founder._id)) {
      return false;
    }

    // Apply preferences if set
    if (currentFounder.preferences) {
      const prefs = currentFounder.preferences;
      
      // Stage filter
      if (prefs.minStage || prefs.maxStage) {
        const stages = ['idea', 'pre-seed', 'seed', 'series-a', 'series-b', 'series-c', 'growth'];
        const founderStageIndex = stages.indexOf(founder.profile.stage);
        const minIndex = prefs.minStage ? stages.indexOf(prefs.minStage) : 0;
        const maxIndex = prefs.maxStage ? stages.indexOf(prefs.maxStage) : stages.length - 1;
        
        if (founderStageIndex < minIndex || founderStageIndex > maxIndex) {
          return false;
        }
      }

      // Industry filter
      if (prefs.industries && prefs.industries.length > 0) {
        const hasMatchingIndustry = founder.profile.industry?.some(ind => 
          prefs.industries.includes(ind)
        );
        if (!hasMatchingIndustry) {
          return false;
        }
      }
    }

    return true;
  });
}

function rankFounders(currentFounder, candidates) {
  return candidates.map(founder => ({
    founder,
    matchScore: calculateMatchScore(currentFounder, founder),
  }))
  .sort((a, b) => b.matchScore - a.matchScore)
  .map(item => item.founder);
}

module.exports = {
  calculateMatchScore,
  filterFounders,
  rankFounders,
};

