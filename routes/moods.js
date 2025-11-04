const express = require('express');
const { body, validationResult } = require('express-validator');
const Mood = require('../models/Mood');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/moods
// @desc    Get all moods for user
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { days = 30, limit = 50 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const moods = await Mood.find({
      user: req.userId,
      date: { $gte: startDate }
    })
    .sort({ date: -1 })
    .limit(parseInt(limit));

    res.json({ data: moods });
  } catch (error) {
    console.error('Get moods error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/moods/:id
// @desc    Get single mood entry
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const mood = await Mood.findOne({ _id: req.params.id, user: req.userId });
    
    if (!mood) {
      return res.status(404).json({ message: 'Mood entry not found' });
    }

    res.json(mood);
  } catch (error) {
    console.error('Get mood error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/moods
// @desc    Create new mood entry
// @access  Private
router.post('/', [
  body('mood').isIn(['very-happy', 'happy', 'neutral', 'sad', 'very-sad']).withMessage('Invalid mood value'),
  body('energy').optional().isInt({ min: 1, max: 10 }).withMessage('Energy must be between 1 and 10'),
  body('stress').optional().isInt({ min: 1, max: 10 }).withMessage('Stress must be between 1 and 10'),
  body('sleep.hours').optional().isFloat({ min: 0, max: 24 }).withMessage('Sleep hours must be between 0 and 24'),
  body('sleep.quality').optional().isIn(['excellent', 'good', 'fair', 'poor']).withMessage('Invalid sleep quality'),
  body('notes').optional().trim().isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const moodData = {
      ...req.body,
      user: req.userId,
      date: req.body.date ? new Date(req.body.date) : new Date()
    };

    // Check if mood entry already exists for this date
    const existingMood = await Mood.findOne({
      user: req.userId,
      date: {
        $gte: new Date(moodData.date.setHours(0, 0, 0, 0)),
        $lt: new Date(moodData.date.setHours(23, 59, 59, 999))
      }
    });

    if (existingMood) {
      return res.status(400).json({ message: 'Mood entry already exists for this date' });
    }

    const mood = new Mood(moodData);
    await mood.save();

    res.status(201).json({ data: mood });
  } catch (error) {
    console.error('Create mood error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/moods/:id
// @desc    Update mood entry
// @access  Private
router.put('/:id', [
  body('mood').optional().isIn(['very-happy', 'happy', 'neutral', 'sad', 'very-sad']).withMessage('Invalid mood value'),
  body('energy').optional().isInt({ min: 1, max: 10 }).withMessage('Energy must be between 1 and 10'),
  body('stress').optional().isInt({ min: 1, max: 10 }).withMessage('Stress must be between 1 and 10'),
  body('notes').optional().trim().isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const mood = await Mood.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true, runValidators: true }
    );

    if (!mood) {
      return res.status(404).json({ message: 'Mood entry not found' });
    }

    res.json({ data: mood });
  } catch (error) {
    console.error('Update mood error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/moods/:id
// @desc    Delete mood entry
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const mood = await Mood.findOneAndDelete({ _id: req.params.id, user: req.userId });
    
    if (!mood) {
      return res.status(404).json({ message: 'Mood entry not found' });
    }

    res.json({ message: 'Mood entry deleted successfully' });
  } catch (error) {
    console.error('Delete mood error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/moods/analytics/trends
// @desc    Get mood trends and analytics
// @access  Private
router.get('/analytics/trends', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const moods = await Mood.find({
      user: req.userId,
      date: { $gte: startDate }
    }).sort({ date: 1 });

    // Calculate trends
    const moodCounts = {
      'very-happy': 0,
      'happy': 0,
      'neutral': 0,
      'sad': 0,
      'very-sad': 0
    };

    let totalEnergy = 0;
    let totalStress = 0;
    let sleepHours = 0;
    let sleepQualityCounts = { excellent: 0, good: 0, fair: 0, poor: 0 };

    moods.forEach(mood => {
      moodCounts[mood.mood]++;
      totalEnergy += mood.energy;
      totalStress += mood.stress;
      
      if (mood.sleep && mood.sleep.hours) {
        sleepHours += mood.sleep.hours;
      }
      
      if (mood.sleep && mood.sleep.quality) {
        sleepQualityCounts[mood.sleep.quality]++;
      }
    });

    const analytics = {
      totalEntries: moods.length,
      moodDistribution: moodCounts,
      averageEnergy: moods.length > 0 ? Math.round((totalEnergy / moods.length) * 10) / 10 : 0,
      averageStress: moods.length > 0 ? Math.round((totalStress / moods.length) * 10) / 10 : 0,
      averageSleepHours: moods.length > 0 ? Math.round((sleepHours / moods.length) * 10) / 10 : 0,
      sleepQualityDistribution: sleepQualityCounts,
      moodTrend: moods.map(mood => ({
        date: mood.date,
        mood: mood.mood,
        energy: mood.energy,
        stress: mood.stress
      }))
    };

    res.json(analytics);
  } catch (error) {
    console.error('Get mood analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/moods/analytics/correlation
// @desc    Get mood correlation with habits
// @access  Private
router.get('/analytics/correlation', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Get moods and habits for the period
    const moods = await Mood.find({
      user: req.userId,
      date: { $gte: startDate }
    }).sort({ date: 1 });

    const Habit = require('../models/Habit');
    const habits = await Habit.find({
      user: req.userId,
      isActive: true
    });

    // Analyze correlation between mood and habit completion
    const correlationData = habits.map(habit => {
      const habitCompletions = habit.completions.filter(completion => 
        completion.date >= startDate
      );

      const correlation = moods.map(mood => {
        const moodDate = new Date(mood.date);
        moodDate.setHours(0, 0, 0, 0);
        
        const wasCompleted = habitCompletions.some(completion => {
          const completionDate = new Date(completion.date);
          completionDate.setHours(0, 0, 0, 0);
          return completionDate.getTime() === moodDate.getTime();
        });

        return {
          date: mood.date,
          mood: mood.mood,
          energy: mood.energy,
          stress: mood.stress,
          habitCompleted: wasCompleted
        };
      });

      return {
        habitId: habit._id,
        habitName: habit.name,
        correlation: correlation
      };
    });

    res.json(correlationData);
  } catch (error) {
    console.error('Get mood correlation error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
