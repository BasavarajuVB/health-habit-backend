const express = require('express');
const { body, validationResult } = require('express-validator');
const Habit = require('../models/Habit');
const Mood = require('../models/Mood');
const Goal = require('../models/Goal');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/ai/suggestions
// @desc    Get AI-powered habit suggestions
// @access  Private
router.get('/suggestions', auth, async (req, res) => {
  try {
    const { category, limit = 5 } = req.query;
    
    // Get user's current habits and mood data
    const [habits, moods] = await Promise.all([
      Habit.find({ user: req.userId, isActive: true }),
      Mood.find({ user: req.userId }).sort({ date: -1 }).limit(30)
    ]);

    // Analyze user patterns
    const analysis = analyzeUserPatterns(habits, moods);
    
    // Generate suggestions based on analysis
    const suggestions = generateHabitSuggestions(analysis, category, parseInt(limit));

    res.json({
      suggestions,
      analysis: {
        strengths: analysis.strengths,
        areasForImprovement: analysis.areasForImprovement,
        moodPatterns: analysis.moodPatterns
      }
    });
  } catch (error) {
    console.error('Get AI suggestions error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/ai/analyze
// @desc    Get AI analysis of user's wellness journey
// @access  Private
router.post('/analyze', [
  body('focus').optional().isIn(['habits', 'moods', 'goals', 'overall']).withMessage('Invalid focus area')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { focus = 'overall' } = req.body;
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Get user data
    const [habits, moods, goals] = await Promise.all([
      Habit.find({ user: req.userId, isActive: true }),
      Mood.find({ user: req.userId, date: { $gte: startDate } }),
      Goal.find({ user: req.userId })
    ]);

    let analysis = {};

    if (focus === 'overall' || focus === 'habits') {
      analysis.habits = analyzeHabits(habits);
    }

    if (focus === 'overall' || focus === 'moods') {
      analysis.moods = analyzeMoods(moods);
    }

    if (focus === 'overall' || focus === 'goals') {
      analysis.goals = analyzeGoals(goals);
    }

    if (focus === 'overall') {
      analysis.overall = generateOverallInsights(habits, moods, goals);
    }

    res.json(analysis);
  } catch (error) {
    console.error('AI analysis error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/ai/motivation
// @desc    Get personalized motivational messages
// @access  Private
router.get('/motivation', auth, async (req, res) => {
  try {
    const [habits, moods, goals] = await Promise.all([
      Habit.find({ user: req.userId, isActive: true }),
      Mood.find({ user: req.userId }).sort({ date: -1 }).limit(7),
      Goal.find({ user: req.userId, status: 'active' })
    ]);

    const motivation = generateMotivationalMessages(habits, moods, goals);
    
    res.json(motivation);
  } catch (error) {
    console.error('Get motivation error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper functions
function analyzeUserPatterns(habits, moods) {
  const analysis = {
    strengths: [],
    areasForImprovement: [],
    moodPatterns: {},
    habitCategories: {},
    completionRates: {}
  };

  // Analyze habit categories
  const categoryCount = {};
  habits.forEach(habit => {
    categoryCount[habit.category] = (categoryCount[habit.category] || 0) + 1;
    analysis.completionRates[habit.name] = habit.completionRate;
  });

  analysis.habitCategories = categoryCount;

  // Identify strengths
  const highCompletionHabits = habits.filter(habit => habit.completionRate > 80);
  if (highCompletionHabits.length > 0) {
    analysis.strengths.push({
      type: 'consistency',
      message: `You're excellent at maintaining ${highCompletionHabits.map(h => h.name).join(', ')}`,
      habits: highCompletionHabits.map(h => h.name)
    });
  }

  // Identify areas for improvement
  const lowCompletionHabits = habits.filter(habit => habit.completionRate < 50);
  if (lowCompletionHabits.length > 0) {
    analysis.areasForImprovement.push({
      type: 'consistency',
      message: `Consider adjusting these habits: ${lowCompletionHabits.map(h => h.name).join(', ')}`,
      habits: lowCompletionHabits.map(h => h.name)
    });
  }

  // Analyze mood patterns
  if (moods.length > 0) {
    const moodCounts = {};
    moods.forEach(mood => {
      moodCounts[mood.mood] = (moodCounts[mood.mood] || 0) + 1;
    });

    analysis.moodPatterns = moodCounts;

    const averageMood = moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length;
    if (averageMood < 3) {
      analysis.areasForImprovement.push({
        type: 'mood',
        message: 'Your mood has been low recently. Consider adding mood-boosting activities.',
        priority: 'high'
      });
    }
  }

  return analysis;
}

function generateHabitSuggestions(analysis, category, limit) {
  const suggestions = [];
  const allSuggestions = [
    {
      name: 'Morning Meditation',
      description: 'Start your day with 5-10 minutes of mindfulness',
      category: 'mindfulness',
      difficulty: 'easy',
      benefits: ['Reduced stress', 'Better focus', 'Improved mood'],
      icon: '🧘‍♀️'
    },
    {
      name: 'Daily Gratitude Journal',
      description: 'Write down 3 things you\'re grateful for each day',
      category: 'mindfulness',
      difficulty: 'easy',
      benefits: ['Increased happiness', 'Better perspective', 'Reduced anxiety'],
      icon: '📝'
    },
    {
      name: '10-Minute Walk',
      description: 'Take a short walk to get fresh air and movement',
      category: 'health',
      difficulty: 'easy',
      benefits: ['Physical activity', 'Mental clarity', 'Vitamin D'],
      icon: '🚶‍♀️'
    },
    {
      name: 'Read 10 Pages',
      description: 'Read at least 10 pages of a book daily',
      category: 'learning',
      difficulty: 'medium',
      benefits: ['Knowledge expansion', 'Improved focus', 'Better sleep'],
      icon: '📚'
    },
    {
      name: 'Drink 8 Glasses of Water',
      description: 'Stay hydrated throughout the day',
      category: 'health',
      difficulty: 'medium',
      benefits: ['Better health', 'Clearer skin', 'More energy'],
      icon: '💧'
    },
    {
      name: 'Digital Detox Hour',
      description: 'Spend one hour without screens before bed',
      category: 'health',
      difficulty: 'medium',
      benefits: ['Better sleep', 'Reduced eye strain', 'More present'],
      icon: '📱'
    },
    {
      name: 'Learn a New Word',
      description: 'Learn and use one new word each day',
      category: 'learning',
      difficulty: 'easy',
      benefits: ['Expanded vocabulary', 'Better communication', 'Mental stimulation'],
      icon: '📖'
    },
    {
      name: 'Practice Deep Breathing',
      description: 'Take 5 deep breaths when feeling stressed',
      category: 'mindfulness',
      difficulty: 'easy',
      benefits: ['Stress relief', 'Better focus', 'Calm mind'],
      icon: '🫁'
    }
  ];

  // Filter by category if specified
  let filteredSuggestions = category ? 
    allSuggestions.filter(s => s.category === category) : 
    allSuggestions;

  // Remove suggestions for habits user already has
  const existingHabits = analysis.habitCategories;
  filteredSuggestions = filteredSuggestions.filter(suggestion => {
    return !Object.keys(existingHabits).some(category => 
      suggestion.category === category
    );
  });

  // Return limited suggestions
  return filteredSuggestions.slice(0, limit);
}

function analyzeHabits(habits) {
  const analysis = {
    totalHabits: habits.length,
    averageCompletionRate: habits.length > 0 ? 
      Math.round(habits.reduce((sum, habit) => sum + habit.completionRate, 0) / habits.length) : 0,
    longestStreak: Math.max(...habits.map(habit => habit.streak.longest), 0),
    categoryDistribution: {},
    recommendations: []
  };

  // Analyze by category
  habits.forEach(habit => {
    analysis.categoryDistribution[habit.category] = 
      (analysis.categoryDistribution[habit.category] || 0) + 1;
  });

  // Generate recommendations
  if (analysis.averageCompletionRate < 50) {
    analysis.recommendations.push({
      type: 'consistency',
      message: 'Consider reducing the number of habits or making them easier to complete.',
      priority: 'high'
    });
  }

  if (analysis.longestStreak > 30) {
    analysis.recommendations.push({
      type: 'achievement',
      message: 'Excellent! You have impressive streak consistency.',
      priority: 'low'
    });
  }

  return analysis;
}

function analyzeMoods(moods) {
  if (moods.length === 0) {
    return {
      totalEntries: 0,
      message: 'No mood data available. Consider tracking your mood daily.'
    };
  }

  const analysis = {
    totalEntries: moods.length,
    averageMood: Math.round(moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length * 10) / 10,
    moodDistribution: {},
    averageEnergy: Math.round(moods.reduce((sum, mood) => sum + mood.energy, 0) / moods.length * 10) / 10,
    averageStress: Math.round(moods.reduce((sum, mood) => sum + mood.stress, 0) / moods.length * 10) / 10,
    recommendations: []
  };

  // Calculate mood distribution
  moods.forEach(mood => {
    analysis.moodDistribution[mood.mood] = 
      (analysis.moodDistribution[mood.mood] || 0) + 1;
  });

  // Generate recommendations
  if (analysis.averageMood < 3) {
    analysis.recommendations.push({
      type: 'mood',
      message: 'Your mood has been low. Consider adding mood-boosting activities like exercise or socializing.',
      priority: 'high'
    });
  }

  if (analysis.averageStress > 7) {
    analysis.recommendations.push({
      type: 'stress',
      message: 'Your stress levels are high. Consider relaxation techniques like meditation or deep breathing.',
      priority: 'high'
    });
  }

  return analysis;
}

function analyzeGoals(goals) {
  const analysis = {
    totalGoals: goals.length,
    activeGoals: goals.filter(g => g.status === 'active').length,
    completedGoals: goals.filter(g => g.status === 'completed').length,
    averageProgress: goals.length > 0 ? 
      Math.round(goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length) : 0,
    overdueGoals: goals.filter(g => g.deadline && new Date(g.deadline) < new Date() && g.status === 'active').length,
    recommendations: []
  };

  // Generate recommendations
  if (analysis.overdueGoals > 0) {
    analysis.recommendations.push({
      type: 'deadline',
      message: `You have ${analysis.overdueGoals} overdue goal(s). Consider adjusting deadlines or breaking them into smaller steps.`,
      priority: 'high'
    });
  }

  if (analysis.averageProgress < 30) {
    analysis.recommendations.push({
      type: 'progress',
      message: 'Your goal progress is low. Consider breaking goals into smaller, more achievable milestones.',
      priority: 'medium'
    });
  }

  return analysis;
}

function generateOverallInsights(habits, moods, goals) {
  const insights = {
    wellnessScore: calculateWellnessScore(habits, moods, goals),
    keyInsights: [],
    actionItems: []
  };

  // Calculate wellness score (0-100)
  const habitScore = habits.length > 0 ? 
    Math.round(habits.reduce((sum, habit) => sum + habit.completionRate, 0) / habits.length) : 0;
  
  const moodScore = moods.length > 0 ? 
    Math.round(moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length * 20) : 0;
  
  const goalScore = goals.length > 0 ? 
    Math.round(goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length) : 0;

  insights.wellnessScore = Math.round((habitScore + moodScore + goalScore) / 3);

  // Generate key insights
  if (insights.wellnessScore > 80) {
    insights.keyInsights.push('You\'re doing excellent! Keep up the great work on your wellness journey.');
  } else if (insights.wellnessScore > 60) {
    insights.keyInsights.push('You\'re making good progress. Focus on consistency to improve further.');
  } else {
    insights.keyInsights.push('There\'s room for improvement. Start with small, manageable changes.');
  }

  // Generate action items
  if (habitScore < 50) {
    insights.actionItems.push('Focus on building consistent daily habits');
  }
  
  if (moodScore < 50) {
    insights.actionItems.push('Add mood-boosting activities to your routine');
  }
  
  if (goalScore < 50) {
    insights.actionItems.push('Break down large goals into smaller milestones');
  }

  return insights;
}

function calculateWellnessScore(habits, moods, goals) {
  // This is a simplified calculation
  // In a real implementation, you'd use more sophisticated algorithms
  let score = 0;
  
  if (habits.length > 0) {
    score += Math.round(habits.reduce((sum, habit) => sum + habit.completionRate, 0) / habits.length);
  }
  
  if (moods.length > 0) {
    score += Math.round(moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length * 20);
  }
  
  if (goals.length > 0) {
    score += Math.round(goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length);
  }
  
  return Math.min(Math.round(score / 3), 100);
}

function generateMotivationalMessages(habits, moods, goals) {
  const messages = [];
  
  // Streak-based motivation
  const longStreaks = habits.filter(habit => habit.streak.current >= 7);
  if (longStreaks.length > 0) {
    messages.push({
      type: 'streak',
      message: `🔥 Amazing! You have ${longStreaks.length} habit(s) with 7+ day streaks!`,
      emoji: '🔥',
      priority: 'high'
    });
  }

  // Goal progress motivation
  const highProgressGoals = goals.filter(goal => goal.progressPercentage > 80);
  if (highProgressGoals.length > 0) {
    messages.push({
      type: 'progress',
      message: `🎯 You're crushing it! ${highProgressGoals.length} goal(s) are 80%+ complete!`,
      emoji: '🎯',
      priority: 'high'
    });
  }

  // Mood-based motivation
  if (moods.length > 0) {
    const recentMood = moods[0];
    if (recentMood.moodScore >= 4) {
      messages.push({
        type: 'mood',
        message: '😊 Your positive mood is shining through! Keep up the great energy!',
        emoji: '😊',
        priority: 'medium'
      });
    } else if (recentMood.moodScore <= 2) {
      messages.push({
        type: 'support',
        message: '💙 Remember, it\'s okay to have tough days. You\'re doing your best, and that\'s enough.',
        emoji: '💙',
        priority: 'high'
      });
    }
  }

  // General motivation
  const dailyCompletions = habits.filter(habit => habit.isCompletedToday()).length;
  if (dailyCompletions > 0) {
    messages.push({
      type: 'daily',
      message: `✨ Great job completing ${dailyCompletions} habit(s) today! Every small step counts!`,
      emoji: '✨',
      priority: 'medium'
    });
  }

  // Default message if no specific achievements
  if (messages.length === 0) {
    messages.push({
      type: 'general',
      message: '🌟 Every journey begins with a single step. You\'ve got this!',
      emoji: '🌟',
      priority: 'low'
    });
  }

  return {
    messages: messages.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    }),
    timestamp: new Date()
  };
}

module.exports = router;
