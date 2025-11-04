const cron = require('node-cron');
const Habit = require('../models/Habit');
const User = require('../models/User');
const { sendHabitReminder, sendStreakCelebration } = require('./emailService');

class ReminderScheduler {
  constructor() {
    this.jobs = new Map();
    this.isRunning = false;
  }

  // Start the reminder scheduler
  start() {
    if (this.isRunning) {
      console.log('Reminder scheduler is already running');
      return;
    }

    console.log('Starting reminder scheduler...');
    this.isRunning = true;

    // Check for reminders every minute
    cron.schedule('* * * * *', async () => {
      await this.checkAndSendReminders();
    });

    // Check for streak celebrations daily at 9 AM
    cron.schedule('0 9 * * *', async () => {
      await this.checkAndSendStreakCelebrations();
    });

    console.log('Reminder scheduler started successfully');
  }

  // Stop the reminder scheduler
  stop() {
    if (!this.isRunning) {
      console.log('Reminder scheduler is not running');
      return;
    }

    console.log('Stopping reminder scheduler...');
    this.isRunning = false;
    console.log('Reminder scheduler stopped');
  }

  // Check and send reminders
  async checkAndSendReminders() {
    try {
      const now = new Date();
      const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
      const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

      console.log(`Checking reminders for ${currentDay} at ${currentTime}`);

      // Find habits with reminders enabled for current day and time
      const habits = await Habit.find({
        'reminder.enabled': true,
        'reminder.days': currentDay,
        'reminder.time': currentTime,
        'isActive': true
      }).populate('user', 'name email');

      console.log(`Found ${habits.length} habits with reminders`);

      for (const habit of habits) {
        if (habit.user && habit.user.email) {
          try {
            const result = await sendHabitReminder(
              habit.user.email,
              habit.user.name,
              habit.name,
              habit.description
            );

            if (result.success) {
              console.log(`Reminder sent successfully for habit: ${habit.name} to ${habit.user.email}`);
            } else {
              console.error(`Failed to send reminder for habit: ${habit.name}`, result.error);
            }
          } catch (error) {
            console.error(`Error sending reminder for habit ${habit.name}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Error in checkAndSendReminders:', error);
    }
  }

  // Check and send streak celebrations
  async checkAndSendStreakCelebrations() {
    try {
      console.log('Checking for streak celebrations...');

      // Find habits with significant streaks (7, 14, 30, 60, 90, 100+ days)
      const milestoneStreaks = [7, 14, 30, 60, 90, 100];
      
      for (const milestone of milestoneStreaks) {
        const habits = await Habit.find({
          'streak.current': milestone,
          'isActive': true
        }).populate('user', 'name email');

        for (const habit of habits) {
          if (habit.user && habit.user.email) {
            try {
              const result = await sendStreakCelebration(
                habit.user.email,
                habit.user.name,
                habit.name,
                habit.streak.current
              );

              if (result.success) {
                console.log(`Streak celebration sent for habit: ${habit.name} (${habit.streak.current} days) to ${habit.user.email}`);
              } else {
                console.error(`Failed to send streak celebration for habit: ${habit.name}`, result.error);
              }
            } catch (error) {
              console.error(`Error sending streak celebration for habit ${habit.name}:`, error);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error in checkAndSendStreakCelebrations:', error);
    }
  }

  // Schedule a specific habit reminder
  scheduleHabitReminder(habit) {
    if (!habit.reminder.enabled) {
      return;
    }

    const jobId = `habit_${habit._id}`;
    
    // Remove existing job if any
    if (this.jobs.has(jobId)) {
      this.jobs.get(jobId).destroy();
    }

    // Create new job for each reminder day
    habit.reminder.days.forEach(day => {
      const dayJobId = `${jobId}_${day}`;
      const cronExpression = this.getCronExpression(habit.reminder.time, day);
      
      const job = cron.schedule(cronExpression, async () => {
        await this.sendHabitReminder(habit);
      }, {
        scheduled: false
      });

      this.jobs.set(dayJobId, job);
      job.start();
      
      console.log(`Scheduled reminder for habit ${habit.name} on ${day} at ${habit.reminder.time}`);
    });
  }

  // Cancel a specific habit reminder
  cancelHabitReminder(habitId) {
    const jobId = `habit_${habitId}`;
    const jobsToRemove = [];

    for (const [key, job] of this.jobs) {
      if (key.startsWith(jobId)) {
        job.destroy();
        jobsToRemove.push(key);
      }
    }

    jobsToRemove.forEach(key => this.jobs.delete(key));
    console.log(`Cancelled reminders for habit ${habitId}`);
  }

  // Get cron expression for a specific time and day
  getCronExpression(time, day) {
    const [hours, minutes] = time.split(':');
    const dayMap = {
      'monday': 1,
      'tuesday': 2,
      'wednesday': 3,
      'thursday': 4,
      'friday': 5,
      'saturday': 6,
      'sunday': 0
    };

    const dayNumber = dayMap[day];
    return `${minutes} ${hours} * * ${dayNumber}`;
  }

  // Send reminder for a specific habit
  async sendHabitReminder(habit) {
    try {
      const user = await User.findById(habit.user);
      if (!user || !user.email) {
        console.log(`No email found for user of habit: ${habit.name}`);
        return;
      }

      const result = await sendHabitReminder(
        user.email,
        user.name,
        habit.name,
        habit.description
      );

      if (result.success) {
        console.log(`Reminder sent for habit: ${habit.name} to ${user.email}`);
      } else {
        console.error(`Failed to send reminder for habit: ${habit.name}`, result.error);
      }
    } catch (error) {
      console.error(`Error sending reminder for habit ${habit.name}:`, error);
    }
  }

  // Get all scheduled jobs
  getScheduledJobs() {
    return Array.from(this.jobs.keys());
  }

  // Clear all jobs
  clearAllJobs() {
    for (const [key, job] of this.jobs) {
      job.destroy();
    }
    this.jobs.clear();
    console.log('All reminder jobs cleared');
  }
}

// Create singleton instance
const reminderScheduler = new ReminderScheduler();

module.exports = reminderScheduler;
