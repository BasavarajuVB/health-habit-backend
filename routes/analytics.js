const express = require('express');
const Habit = require('../models/Habit');
const Mood = require('../models/Mood');
const Goal = require('../models/Goal');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/analytics/dashboard
// @desc    Get comprehensive dashboard analytics
// @access  Private
router.get('/dashboard', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Get all user data
    const [habits, moods, goals] = await Promise.all([
      Habit.find({ user: req.userId, isActive: true }),
      Mood.find({ user: req.userId, date: { $gte: startDate } }),
      Goal.find({ user: req.userId })
    ]);

    // Calculate habit analytics
    const habitAnalytics = {
      totalHabits: habits.length,
      completedToday: habits.filter(habit => habit.isCompletedToday).length,
      totalCompletions: habits.reduce((sum, habit) => sum + habit.completions.length, 0),
      averageStreak: habits.length > 0 ? 
        Math.round(habits.reduce((sum, habit) => sum + habit.streak.current, 0) / habits.length) : 0,
      longestStreak: Math.max(...habits.map(habit => habit.streak.longest), 0),
      completionRate: habits.length > 0 ? 
        Math.round(habits.reduce((sum, habit) => sum + habit.completionRate, 0) / habits.length) : 0
    };

    // Calculate mood analytics
    const moodAnalytics = {
      totalEntries: moods.length,
      averageMood: moods.length > 0 ? 
        Math.round(moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length * 10) / 10 : 0,
      averageEnergy: moods.length > 0 ? 
        Math.round(moods.reduce((sum, mood) => sum + mood.energy, 0) / moods.length * 10) / 10 : 0,
      averageStress: moods.length > 0 ? 
        Math.round(moods.reduce((sum, mood) => sum + mood.stress, 0) / moods.length * 10) / 10 : 0,
      moodDistribution: {
        'very-happy': moods.filter(m => m.mood === 'very-happy').length,
        'happy': moods.filter(m => m.mood === 'happy').length,
        'neutral': moods.filter(m => m.mood === 'neutral').length,
        'sad': moods.filter(m => m.mood === 'sad').length,
        'very-sad': moods.filter(m => m.mood === 'very-sad').length
      }
    };

    // Calculate goal analytics
    const goalAnalytics = {
      totalGoals: goals.length,
      activeGoals: goals.filter(g => g.status === 'active').length,
      completedGoals: goals.filter(g => g.status === 'completed').length,
      averageProgress: goals.length > 0 ? 
        Math.round(goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length) : 0,
      overdueGoals: goals.filter(g => g.deadline && new Date(g.deadline) < new Date() && g.status === 'active').length
    };

    // Calculate weekly trends
    const weeklyTrends = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const dayHabits = habits.filter(habit => 
        habit.completions.some(completion => {
          const completionDate = new Date(completion.date);
          completionDate.setHours(0, 0, 0, 0);
          return completionDate.getTime() === date.getTime();
        })
      );

      const dayMoods = moods.filter(mood => {
        const moodDate = new Date(mood.date);
        moodDate.setHours(0, 0, 0, 0);
        return moodDate.getTime() === date.getTime();
      });

      weeklyTrends.push({
        date: date.toISOString().split('T')[0],
        habitsCompleted: dayHabits.length,
        totalHabits: habits.length,
        mood: dayMoods.length > 0 ? dayMoods[0].mood : null,
        energy: dayMoods.length > 0 ? dayMoods[0].energy : null
      });
    }

    const dashboard = {
      habits: habitAnalytics,
      moods: moodAnalytics,
      goals: goalAnalytics,
      weeklyTrends,
      insights: generateInsights(habitAnalytics, moodAnalytics, goalAnalytics)
    };

    res.json({ data: dashboard });
  } catch (error) {
    console.error('Get dashboard analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/analytics/trends
// @desc    Get detailed trends analysis
// @access  Private
router.get('/trends', auth, async (req, res) => {
  try {
    const { days = 90, type = 'all' } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    let trends = {};

    if (type === 'all' || type === 'habits') {
      const habits = await Habit.find({ user: req.userId, isActive: true });
      
      trends.habits = habits.map(habit => {
        const completions = habit.completions.filter(completion => completion.date >= startDate);
        
        return {
          habitId: habit._id,
          habitName: habit.name,
          category: habit.category,
          currentStreak: habit.streak.current,
          longestStreak: habit.streak.longest,
          completionRate: habit.completionRate,
          recentCompletions: completions.slice(-30).map(c => ({
            date: c.date,
            value: c.value
          }))
        };
      });
    }

    if (type === 'all' || type === 'moods') {
      const moods = await Mood.find({ 
        user: req.userId, 
        date: { $gte: startDate } 
      }).sort({ date: 1 });

      trends.moods = {
        moodTrend: moods.map(mood => ({
          date: mood.date,
          mood: mood.mood,
          energy: mood.energy,
          stress: mood.stress
        })),
        averageMood: moods.length > 0 ? 
          Math.round(moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length * 10) / 10 : 0,
        moodStability: calculateMoodStability(moods)
      };
    }

    if (type === 'all' || type === 'goals') {
      const goals = await Goal.find({ user: req.userId });
      
      trends.goals = goals.map(goal => ({
        goalId: goal._id,
        title: goal.title,
        category: goal.category,
        progressPercentage: goal.progressPercentage,
        status: goal.status,
        deadline: goal.deadline,
        daysRemaining: goal.daysRemaining
      }));
    }

    res.json(trends);
  } catch (error) {
    console.error('Get trends error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/analytics/insights
// @desc    Get AI-powered insights and recommendations
// @access  Private
router.get('/insights', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const [habits, moods, goals] = await Promise.all([
      Habit.find({ user: req.userId, isActive: true }),
      Mood.find({ user: req.userId, date: { $gte: startDate } }),
      Goal.find({ user: req.userId, status: 'active' })
    ]);

    const insights = {
      recommendations: generateRecommendations(habits, moods, goals),
      patterns: identifyPatterns(habits, moods, goals),
      achievements: identifyAchievements(habits, moods, goals),
      challenges: identifyChallenges(habits, moods, goals)
    };

    res.json(insights);
  } catch (error) {
    console.error('Get insights error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper functions
function generateInsights(habits, moods, goals) {
  const insights = [];

  if (habits.completionRate > 80) {
    insights.push("Great job! You're maintaining excellent habit consistency.");
  } else if (habits.completionRate < 50) {
    insights.push("Consider reducing the number of habits or adjusting their difficulty.");
  }

  if (moods.averageMood > 4) {
    insights.push("Your mood has been consistently positive. Keep up the great work!");
  } else if (moods.averageMood < 3) {
    insights.push("Consider adding mood-boosting activities to your routine.");
  }

  if (goals.averageProgress > 70) {
    insights.push("You're making excellent progress on your goals!");
  } else if (goals.averageProgress < 30) {
    insights.push("Consider breaking down your goals into smaller, more manageable steps.");
  }

  return insights;
}

function calculateMoodStability(moods) {
  if (moods.length < 2) return 0;
  
  const moodScores = moods.map(mood => mood.moodScore);
  const average = moodScores.reduce((sum, score) => sum + score, 0) / moodScores.length;
  const variance = moodScores.reduce((sum, score) => sum + Math.pow(score - average, 2), 0) / moodScores.length;
  
  return Math.round((1 - Math.sqrt(variance) / 5) * 100); // Higher is more stable
}

function generateRecommendations(habits, moods, goals) {
  const recommendations = [];

  // Habit-based recommendations
  const lowCompletionHabits = habits.filter(habit => habit.completionRate < 50);
  if (lowCompletionHabits.length > 0) {
    recommendations.push({
      type: 'habit',
      message: `Consider adjusting or pausing these habits: ${lowCompletionHabits.map(h => h.name).join(', ')}`,
      priority: 'medium'
    });
  }

  // Mood-based recommendations
  if (moods.length > 0) {
    const averageMood = moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length;
    if (averageMood < 3) {
      recommendations.push({
        type: 'mood',
        message: 'Your mood has been low recently. Consider adding activities that bring you joy.',
        priority: 'high'
      });
    }
  }

  // Goal-based recommendations
  const overdueGoals = goals.filter(goal => goal.deadline && new Date(goal.deadline) < new Date());
  if (overdueGoals.length > 0) {
    recommendations.push({
      type: 'goal',
      message: `You have ${overdueGoals.length} overdue goal(s). Consider adjusting deadlines or breaking them into smaller steps.`,
      priority: 'high'
    });
  }

  return recommendations;
}

function identifyPatterns(habits, moods, goals) {
  const patterns = [];

  // Pattern: High mood days correlate with habit completion
  if (moods.length > 0 && habits.length > 0) {
    const highMoodDays = moods.filter(mood => mood.moodScore >= 4);
    // This would require more complex analysis in a real implementation
    patterns.push({
      type: 'correlation',
      description: 'Mood and habit completion may be related',
      confidence: 'medium'
    });
  }

  return patterns;
}

function identifyAchievements(habits, moods, goals) {
  const achievements = [];

  // Streak achievements
  const longStreaks = habits.filter(habit => habit.streak.current >= 7);
  if (longStreaks.length > 0) {
    achievements.push({
      type: 'streak',
      message: `Congratulations! You have ${longStreaks.length} habit(s) with 7+ day streaks!`,
      icon: '🔥'
    });
  }

  // Goal achievements
  const completedGoals = goals.filter(goal => goal.status === 'completed');
  if (completedGoals.length > 0) {
    achievements.push({
      type: 'goal',
      message: `Amazing! You've completed ${completedGoals.length} goal(s)!`,
      icon: '🎯'
    });
  }

  return achievements;
}

function identifyChallenges(habits, moods, goals) {
  const challenges = [];

  // Low completion rate
  const lowCompletionHabits = habits.filter(habit => habit.completionRate < 30);
  if (lowCompletionHabits.length > 0) {
    challenges.push({
      type: 'consistency',
      message: `You're struggling with consistency on ${lowCompletionHabits.length} habit(s). Consider reducing the number or adjusting the difficulty.`,
      severity: 'medium'
    });
  }

  // Overdue goals
  const overdueGoals = goals.filter(goal => goal.deadline && new Date(goal.deadline) < new Date());
  if (overdueGoals.length > 0) {
    challenges.push({
      type: 'deadline',
      message: `You have ${overdueGoals.length} overdue goal(s). Consider adjusting deadlines or breaking them into smaller steps.`,
      severity: 'high'
    });
  }

  return challenges;
}

module.exports = router;
