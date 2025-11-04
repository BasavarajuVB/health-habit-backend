const mongoose = require('mongoose');

const habitSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Habit name is required'],
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  category: {
    type: String,
    enum: ['health', 'fitness', 'mindfulness', 'learning', 'productivity', 'social', 'other'],
    required: true
  },
  frequency: {
    type: String,
    enum: ['daily', 'weekly', 'monthly'],
    default: 'daily'
  },
  targetValue: {
    type: Number,
    default: 1
  },
  unit: {
    type: String,
    default: 'times'
  },
  color: {
    type: String,
    default: '#3B82F6'
  },
  icon: {
    type: String,
    default: '📝'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  reminder: {
    enabled: {
      type: Boolean,
      default: false
    },
    time: {
      type: String,
      default: '09:00'
    },
    days: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }]
  },
  streak: {
    current: {
      type: Number,
      default: 0
    },
    longest: {
      type: Number,
      default: 0
    },
    lastCompleted: {
      type: Date
    }
  },
  completions: [{
    date: {
      type: Date,
      required: true
    },
    value: {
      type: Number,
      default: 1
    },
    notes: {
      type: String,
      trim: true
    }
  }],
  milestones: [{
    name: {
      type: String,
      required: true
    },
    target: {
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
  }]
}, {
  timestamps: true
});

// Index for efficient queries
habitSchema.index({ user: 1, isActive: 1 });
habitSchema.index({ user: 1, 'completions.date': 1 });

// Virtual for completion rate
habitSchema.virtual('completionRate').get(function() {
  if (this.completions.length === 0) return 0;
  
  const totalDays = Math.ceil((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24));
  const completedDays = this.completions.length;
  
  return Math.round((completedDays / totalDays) * 100);
});

// Method to check if habit was completed today
habitSchema.methods.isCompletedToday = function() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return this.completions.some(completion => {
    const completionDate = new Date(completion.date);
    completionDate.setHours(0, 0, 0, 0);
    return completionDate.getTime() === today.getTime();
  });
};

// Method to get streak
habitSchema.methods.getCurrentStreak = function() {
  if (this.completions.length === 0) return 0;
  
  const sortedCompletions = this.completions
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  
  let streak = 0;
  let currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  for (let completion of sortedCompletions) {
    const completionDate = new Date(completion.date);
    completionDate.setHours(0, 0, 0, 0);
    
    const daysDiff = Math.floor((currentDate - completionDate) / (1000 * 60 * 60 * 24));
    
    if (daysDiff === streak) {
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    } else {
      break;
    }
  }
  
  return streak;
};

module.exports = mongoose.model('Habit', habitSchema);
