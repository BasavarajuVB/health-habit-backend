const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/social/leaderboard
// @desc    Get leaderboard data
// @access  Private
router.get('/leaderboard', auth, async (req, res) => {
  try {
    const { type = 'habits', period = 'week' } = req.query;
    
    let leaderboard = [];
    
    if (type === 'habits') {
      // Get users with most completed habits
      const users = await User.find({})
        .select('name email avatar stats')
        .sort({ 'stats.totalHabitsCompleted': -1 })
        .limit(10);
      
      leaderboard = users.map((user, index) => ({
        rank: index + 1,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar
        },
        score: user.stats?.totalHabitsCompleted || 0,
        type: 'habits'
      }));
    } else if (type === 'streaks') {
      // Get users with longest streaks
      const habits = await Habit.find({})
        .populate('user', 'name email avatar')
        .sort({ 'streak.current': -1 })
        .limit(10);
      
      leaderboard = habits.map((habit, index) => ({
        rank: index + 1,
        user: {
          _id: habit.user._id,
          name: habit.user.name,
          email: habit.user.email,
          avatar: habit.user.avatar
        },
        score: habit.streak.current,
        habitName: habit.name,
        type: 'streaks'
      }));
    }
    
    res.json({ leaderboard, type, period });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/social/share
// @desc    Share progress on social media
// @access  Private
router.post('/share', [
  body('platform').isIn(['facebook', 'twitter', 'linkedin', 'instagram', 'whatsapp']).withMessage('Invalid platform'),
  body('content').optional().isString().withMessage('Content must be a string'),
  body('imageUrl').optional().isURL().withMessage('Image URL must be valid')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { platform, content, imageUrl } = req.body;
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate share URLs based on platform
    const shareUrls = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(process.env.CLIENT_URL || 'http://localhost:3000')}`,
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(content || 'Check out my progress on MindTrack!')}&url=${encodeURIComponent(process.env.CLIENT_URL || 'http://localhost:3000')}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(process.env.CLIENT_URL || 'http://localhost:3000')}`,
      instagram: `https://www.instagram.com/`, // Instagram doesn't support direct sharing
      whatsapp: `https://wa.me/?text=${encodeURIComponent(content || 'Check out my progress on MindTrack!')} ${encodeURIComponent(process.env.CLIENT_URL || 'http://localhost:3000')}`
    };

    const shareUrl = shareUrls[platform];
    
    if (!shareUrl) {
      return res.status(400).json({ message: 'Invalid platform' });
    }

    res.json({ 
      message: 'Share URL generated successfully',
      shareUrl,
      platform,
      content: content || 'Check out my progress on MindTrack!'
    });
  } catch (error) {
    console.error('Share progress error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/social/stats
// @desc    Get user's social stats
// @access  Private
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get user's progress stats
    const habits = await Habit.find({ user: req.userId });
    const goals = await Goal.find({ user: req.userId });

    const totalHabits = habits.length;
    const completedToday = habits.filter(habit => habit.isCompletedToday).length;
    const totalGoals = goals.length;
    const completedGoals = goals.filter(goal => goal.status === 'completed').length;
    const currentStreak = Math.max(...habits.map(habit => habit.streak.current), 0);
    
    // Calculate total habits completed (sum of all completions across all habits)
    const totalHabitsCompleted = habits.reduce((sum, habit) => sum + habit.completions.length, 0);
    
    // Calculate total days tracked (unique days with mood entries or habit completions)
    const moodEntries = await require('../models/Mood').find({ user: req.userId });
    const uniqueDays = new Set();
    
    // Add days from habit completions
    habits.forEach(habit => {
      habit.completions.forEach(completion => {
        const date = new Date(completion.date);
        date.setHours(0, 0, 0, 0);
        uniqueDays.add(date.toISOString().split('T')[0]);
      });
    });
    
    // Add days from mood entries
    moodEntries.forEach(mood => {
      const date = new Date(mood.date);
      date.setHours(0, 0, 0, 0);
      uniqueDays.add(date.toISOString().split('T')[0]);
    });
    
    const totalDaysTracked = uniqueDays.size;

    res.json({
      totalHabits,
      completedToday,
      totalGoals,
      completedGoals,
      currentStreak,
      totalHabitsCompleted,
      totalDaysTracked
    });
  } catch (error) {
    console.error('Get social stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;