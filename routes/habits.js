const express = require('express');
const { body, validationResult } = require('express-validator');
const Habit = require('../models/Habit');
const auth = require('../middleware/auth');
const reminderScheduler = require('../services/reminderScheduler');

const router = express.Router();


router.get('/', auth, async (req, res) => {
  try {
    const { category, isActive } = req.query;
    const filter = { user: req.userId };
    
    if (category) filter.category = category;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const habits = await Habit.find(filter).sort({ createdAt: -1 });
    res.json({ data: habits });
  } catch (error) {
    console.error('Get habits error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/habits/:id
// @desc    Get single habit
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const habit = await Habit.findOne({ _id: req.params.id, user: req.userId });
    
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    res.json({ data: habit });
  } catch (error) {
    console.error('Get habit error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/habits
// @desc    Create new habit
// @access  Private
router.post('/', [
  body('name').trim().isLength({ min: 1 }).withMessage('Habit name is required'),
  body('category').isIn(['health', 'fitness', 'mindfulness', 'learning', 'productivity', 'social', 'other']).withMessage('Invalid category'),
  body('frequency').optional().isIn(['daily', 'weekly', 'monthly']).withMessage('Invalid frequency'),
  body('targetValue').optional().isNumeric().withMessage('Target value must be a number'),
  body('reminder.days').optional().isArray().withMessage('Reminder days must be an array'),
  body('reminder.days.*').optional().isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid reminder day')
], auth, async (req, res) => {
  try {
    console.log('Create habit request body:', req.body);
    console.log('Create habit request headers:', req.headers);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const habitData = {
      ...req.body,
      user: req.userId
    };

    const habit = new Habit(habitData);
    await habit.save();

    // Schedule reminder if enabled
    if (habit.reminder && habit.reminder.enabled) {
      reminderScheduler.scheduleHabitReminder(habit);
    }

    res.status(201).json({ data: habit });
  } catch (error) {
    console.error('Create habit error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/habits/:id
// @desc    Update habit
// @access  Private
router.put('/:id', [
  body('name').optional().trim().isLength({ min: 1 }).withMessage('Habit name cannot be empty'),
  body('category').optional().isIn(['health', 'fitness', 'mindfulness', 'learning', 'productivity', 'social', 'other']).withMessage('Invalid category'),
  body('frequency').optional().isIn(['daily', 'weekly', 'monthly']).withMessage('Invalid frequency')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const habit = await Habit.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true, runValidators: true }
    );

    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    // Update reminder schedule if reminder settings changed
    if (req.body.reminder !== undefined) {
      reminderScheduler.cancelHabitReminder(habit._id);
      if (habit.reminder && habit.reminder.enabled) {
        reminderScheduler.scheduleHabitReminder(habit);
      }
    }

    res.json({ data: habit });
  } catch (error) {
    console.error('Update habit error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/habits/:id
// @desc    Delete habit
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const habit = await Habit.findOneAndDelete({ _id: req.params.id, user: req.userId });
    
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    // Cancel reminder schedule when habit is deleted
    reminderScheduler.cancelHabitReminder(habit._id);

    res.json({ message: 'Habit deleted successfully' });
  } catch (error) {
    console.error('Delete habit error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/habits/:id/complete
// @desc    Mark habit as completed
// @access  Private
router.post('/:id/complete', [
  body('value').optional().isNumeric().withMessage('Value must be a number'),
  body('notes').optional().trim().isLength({ max: 200 }).withMessage('Notes cannot exceed 200 characters')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { value = 1, notes = '' } = req.body;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const habit = await Habit.findOne({ _id: req.params.id, user: req.userId });
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    // Check if already completed today
    const existingCompletion = habit.completions.find(completion => {
      const completionDate = new Date(completion.date);
      completionDate.setHours(0, 0, 0, 0);
      return completionDate.getTime() === today.getTime();
    });

    if (existingCompletion) {
      return res.status(400).json({ message: 'Habit already completed today' });
    }

    // Add completion
    habit.completions.push({
      date: today,
      value: value,
      notes: notes
    });

    // Update streak
    const currentStreak = habit.getCurrentStreak();
    habit.streak.current = currentStreak;
    if (currentStreak > habit.streak.longest) {
      habit.streak.longest = currentStreak;
    }
    habit.streak.lastCompleted = today;

    await habit.save();

    res.json({
      message: 'Habit completed successfully',
      habit: habit,
      streak: currentStreak
    });
  } catch (error) {
    console.error('Complete habit error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/habits/:id/complete
// @desc    Remove habit completion for today
// @access  Private
router.delete('/:id/complete', auth, async (req, res) => {
  try {
    const habit = await Habit.findOne({ _id: req.params.id, user: req.userId });
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Remove today's completion
    habit.completions = habit.completions.filter(completion => {
      const completionDate = new Date(completion.date);
      completionDate.setHours(0, 0, 0, 0);
      return completionDate.getTime() !== today.getTime();
    });

    // Recalculate streak
    const currentStreak = habit.getCurrentStreak();
    habit.streak.current = currentStreak;

    await habit.save();

    res.json({
      message: 'Habit completion removed',
      habit: habit,
      streak: currentStreak
    });
  } catch (error) {
    console.error('Remove completion error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/habits/:id/analytics
// @desc    Get habit analytics
// @access  Private
router.get('/:id/analytics', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const habit = await Habit.findOne({ _id: req.params.id, user: req.userId });
    
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const completions = habit.completions.filter(completion => 
      completion.date >= startDate
    );

    const analytics = {
      totalCompletions: completions.length,
      completionRate: habit.completionRate,
      currentStreak: habit.streak.current,
      longestStreak: habit.streak.longest,
      averagePerWeek: Math.round((completions.length / parseInt(days)) * 7),
      recentCompletions: completions.slice(-7).reverse()
    };

    res.json(analytics);
  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/habits/dashboard/today
// @desc    Get today's habits for dashboard
// @access  Private
router.get('/dashboard/today', auth, async (req, res) => {
  try {
    const habits = await Habit.find({ user: req.userId, isActive: true });
    
    const todayHabits = habits.map(habit => ({
      ...habit.toObject(),
      isCompletedToday: habit.isCompletedToday(),
      currentStreak: habit.getCurrentStreak()
    }));

    res.json({ data: todayHabits });
  } catch (error) {
    console.error('Get today habits error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/habits/test-reminder/:id
// @desc    Test reminder for a specific habit
// @access  Private
router.post('/test-reminder/:id', auth, async (req, res) => {
  try {
    const habit = await Habit.findOne({ _id: req.params.id, user: req.userId }).populate('user', 'name email');
    
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    if (!habit.user || !habit.user.email) {
      return res.status(400).json({ message: 'User email not found' });
    }

    // Import email service
    const { sendHabitReminder } = require('../services/emailService');
    
    const result = await sendHabitReminder(
      habit.user.email,
      habit.user.name,
      habit.name,
      habit.description
    );

    if (result.success) {
      res.json({ message: 'Test reminder sent successfully', messageId: result.messageId });
    } else {
      res.status(500).json({ message: 'Failed to send test reminder', error: result.error });
    }
  } catch (error) {
    console.error('Test reminder error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
