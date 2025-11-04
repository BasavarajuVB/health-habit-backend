const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Goal title is required'],
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  category: {
    type: String,
    enum: ['health', 'fitness', 'career', 'education', 'personal', 'financial', 'social', 'other'],
    required: true
  },
  type: {
    type: String,
    enum: ['habit', 'milestone', 'target'],
    required: true
  },
  targetValue: {
    type: Number,
    required: true
  },
  currentValue: {
    type: Number,
    default: 0
  },
  unit: {
    type: String,
    default: 'times'
  },
  deadline: {
    type: Date
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'completed', 'cancelled'],
    default: 'active'
  },
  color: {
    type: String,
    default: '#10B981'
  },
  icon: {
    type: String,
    default: '🎯'
  },
  milestones: [{
    name: {
      type: String,
      required: true
    },
    targetValue: {
      type: Number,
      required: true
    },
    achieved: {
      type: Boolean,
      default: false
    },
    achievedAt: {
      type: Date
    }
  }],
  progress: [{
    date: {
      type: Date,
      required: true
    },
    value: {
      type: Number,
      required: true
    },
    notes: {
      type: String,
      trim: true
    }
  }],
  relatedHabits: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Habit'
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  sharedWith: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }]
}, {
  timestamps: true
});

// Index for efficient queries
goalSchema.index({ user: 1, status: 1 });
goalSchema.index({ user: 1, deadline: 1 });
goalSchema.index({ isPublic: 1 });

// Virtual for progress percentage
goalSchema.virtual('progressPercentage').get(function() {
  if (this.targetValue === 0) return 0;
  return Math.min(Math.round((this.currentValue / this.targetValue) * 100), 100);
});

// Virtual for days remaining
goalSchema.virtual('daysRemaining').get(function() {
  if (!this.deadline) return null;
  
  const now = new Date();
  const deadline = new Date(this.deadline);
  const diffTime = deadline - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays > 0 ? diffDays : 0;
});

// Method to update progress
goalSchema.methods.updateProgress = function(value, notes = '') {
  this.currentValue = Math.min(this.currentValue + value, this.targetValue);
  
  this.progress.push({
    date: new Date(),
    value: value,
    notes: notes
  });
  
  // Check if goal is completed
  if (this.currentValue >= this.targetValue && this.status === 'active') {
    this.status = 'completed';
  }
  
  // Check milestones
  this.milestones.forEach(milestone => {
    if (!milestone.achieved && this.currentValue >= milestone.targetValue) {
      milestone.achieved = true;
      milestone.achievedAt = new Date();
    }
  });
  
  return this.save();
};

// Method to get progress trend
goalSchema.methods.getProgressTrend = function(days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return this.progress.filter(entry => entry.date >= startDate);
};

module.exports = mongoose.model('Goal', goalSchema);
