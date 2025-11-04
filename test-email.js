const { sendHabitReminder, sendStreakCelebration } = require('./services/emailService');

// Test email functionality
async function testEmail() {
  console.log('Testing email functionality...');
  
  try {
    // Test habit reminder
    console.log('Sending test habit reminder...');
    const reminderResult = await sendHabitReminder(
      'test@example.com', // Replace with your email
      'Test User',
      'Drink Water',
      'Stay hydrated throughout the day'
    );
    
    if (reminderResult.success) {
      console.log('✅ Habit reminder sent successfully!');
    } else {
      console.log('❌ Failed to send habit reminder:', reminderResult.error);
    }
    
    // Test streak celebration
    console.log('Sending test streak celebration...');
    const streakResult = await sendStreakCelebration(
      'test@example.com', // Replace with your email
      'Test User',
      'Exercise',
      7
    );
    
    if (streakResult.success) {
      console.log('✅ Streak celebration sent successfully!');
    } else {
      console.log('❌ Failed to send streak celebration:', streakResult.error);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test if this file is executed directly
if (require.main === module) {
  testEmail();
}

module.exports = { testEmail };
