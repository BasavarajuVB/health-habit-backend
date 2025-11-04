const mongoose = require('mongoose');

const moodSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  mood: {
    type: String,
    enum: ['very-happy', 'happy', 'neutral', 'sad', 'very-sad'],
    required: true
  },
  energy: {
    type: Number,
    min: 1,
    max: 10,
    default: 5
  },
  stress: {
    type: Number,
    min: 1,
    max: 10,
    default: 5
  },
  sleep: {
    hours: {
      type: Number,
      min: 0,
      max: 24
    },
    quality: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    }
  },
  activities: [{
    type: String,
    trim: true
  }],
  notes: {
    type: String,
    trim: true,
    maxlength: 500
  },
  tags: [{
    type: String,
    trim: true
  }],
  weather: {
    type: String,
    enum: ['sunny', 'cloudy', 'rainy', 'snowy', 'stormy']
  },
  location: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
moodSchema.index({ user: 1, date: -1 });
moodSchema.index({ user: 1, mood: 1 });

// Virtual for mood score (1-5 scale)
moodSchema.virtual('moodScore').get(function() {
  const moodScores = {
    'very-happy': 5,
    'happy': 4,
    'neutral': 3,
    'sad': 2,
    'very-sad': 1
  };
  return moodScores[this.mood];
});

// Method to get mood trend over time
moodSchema.statics.getMoodTrend = function(userId, days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return this.find({
    user: userId,
    date: { $gte: startDate }
  }).sort({ date: 1 });
};

// Method to get average mood for period
moodSchema.statics.getAverageMood = function(userId, days = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return this.aggregate([
    {
      $match: {
        user: mongoose.Types.ObjectId(userId),
        date: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: null,
        averageMood: { $avg: '$moodScore' },
        averageEnergy: { $avg: '$energy' },
        averageStress: { $avg: '$stress' },
        count: { $sum: 1 }
      }
    }
  ]);
};

module.exports = mongoose.model('Mood', moodSchema);
