const express = require('express');
const { body, validationResult } = require('express-validator');
const Goal = require('../models/Goal');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/goals
// @desc    Get all goals for user
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { status, category, priority } = req.query;
    const filter = { user: req.userId };
    
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;

    const goals = await Goal.find(filter).sort({ createdAt: -1 });
    res.json({ data: goals });
  } catch (error) {
    console.error('Get goals error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/goals/:id
// @desc    Get single goal
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.userId });
    
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    res.json({ data: goal });
  } catch (error) {
    console.error('Get goal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/goals
// @desc    Create new goal
// @access  Private
router.post('/', [
  body('title').trim().isLength({ min: 1 }).withMessage('Goal title is required'),
  body('category').isIn(['health', 'fitness', 'career', 'education', 'personal', 'financial', 'social', 'other']).withMessage('Invalid category'),
  body('type').isIn(['habit', 'milestone', 'target']).withMessage('Invalid goal type'),
  body('targetValue').isNumeric().withMessage('Target value must be a number'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
  body('deadline').optional().isISO8601().withMessage('Invalid deadline format')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const goalData = {
      ...req.body,
      user: req.userId
    };

    const goal = new Goal(goalData);
    await goal.save();

    res.status(201).json({ data: goal });
  } catch (error) {
    console.error('Create goal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/goals/:id
// @desc    Update goal
// @access  Private
router.put('/:id', [
  body('title').optional().trim().isLength({ min: 1 }).withMessage('Goal title cannot be empty'),
  body('category').optional().isIn(['health', 'fitness', 'career', 'education', 'personal', 'financial', 'social', 'other']).withMessage('Invalid category'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
  body('status').optional().isIn(['active', 'paused', 'completed', 'cancelled']).withMessage('Invalid status')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const goal = await Goal.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true, runValidators: true }
    );

    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    res.json({ data: goal });
  } catch (error) {
    console.error('Update goal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/goals/:id
// @desc    Delete goal
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.userId });
    
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    res.json({ message: 'Goal deleted successfully' });
  } catch (error) {
    console.error('Delete goal error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/goals/:id/progress
// @desc    Update goal progress
// @access  Private
router.post('/:id/progress', [
  body('value').isNumeric().withMessage('Progress value must be a number'),
  body('notes').optional().trim().isLength({ max: 200 }).withMessage('Notes cannot exceed 200 characters'),
  body('setValue').optional().isBoolean().withMessage('setValue must be a boolean')
], auth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { value, notes = '', setValue = false } = req.body;
    console.log('Progress update request:', { value, notes, setValue, goalId: req.params.id });
    
    const goal = await Goal.findOne({ _id: req.params.id, user: req.userId });
    
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    console.log('Goal before update:', { 
      currentValue: goal.currentValue, 
      targetValue: goal.targetValue, 
      status: goal.status 
    });

    if (goal.status !== 'active') {
      return res.status(400).json({ message: 'Cannot update progress for inactive goal' });
    }

    if (setValue) {
      // Set specific value
      goal.currentValue = Math.min(value, goal.targetValue);
      goal.progress.push({
        date: new Date(),
        value: value - goal.currentValue,
        notes: notes
      });
      
      // Check if goal is completed
      if (goal.currentValue >= goal.targetValue) {
        goal.status = 'completed';
      }
      
      await goal.save();
    } else {
      // Increment progress
      await goal.updateProgress(value, notes);
    }

    console.log('Goal after update:', { 
      currentValue: goal.currentValue, 
      targetValue: goal.targetValue, 
      progressPercentage: goal.progressPercentage,
      status: goal.status 
    });

    res.json({
      message: 'Progress updated successfully',
      data: {
        goal: goal,
        progressPercentage: goal.progressPercentage
      }
    });
  } catch (error) {
    console.error('Update progress error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/goals/:id/analytics
// @desc    Get goal analytics
// @access  Private
router.get('/:id/analytics', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const goal = await Goal.findOne({ _id: req.params.id, user: req.userId });
    
    if (!goal) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const progress = goal.getProgressTrend(parseInt(days));

    const analytics = {
      currentValue: goal.currentValue,
      targetValue: goal.targetValue,
      progressPercentage: goal.progressPercentage,
      daysRemaining: goal.daysRemaining,
      status: goal.status,
      milestones: goal.milestones,
      recentProgress: progress.slice(-7).reverse(),
      averageDailyProgress: progress.length > 0 ? 
        Math.round((goal.currentValue / progress.length) * 10) / 10 : 0
    };

    res.json(analytics);
  } catch (error) {
    console.error('Get goal analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/goals/dashboard/overview
// @desc    Get goals dashboard overview
// @access  Private
router.get('/dashboard/overview', auth, async (req, res) => {
  try {
    const goals = await Goal.find({ user: req.userId });
    
    const overview = {
      total: goals.length,
      active: goals.filter(g => g.status === 'active').length,
      completed: goals.filter(g => g.status === 'completed').length,
      overdue: goals.filter(g => g.deadline && new Date(g.deadline) < new Date() && g.status === 'active').length,
      averageProgress: goals.length > 0 ? 
        Math.round(goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length) : 0,
      recentGoals: goals.slice(0, 5)
    };

    res.json(overview);
  } catch (error) {
    console.error('Get goals overview error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
