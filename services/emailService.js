const nodemailer = require('nodemailer');

// Create transporter (using Gmail as example - you can configure with your email provider)
const createTransporter = () => {
  return nodemailer.createTransporter({
    service: 'gmail', // You can use other services like 'outlook', 'yahoo', etc.
    auth: {
      user: process.env.EMAIL_USER || 'your-email@gmail.com',
      pass: process.env.EMAIL_PASS || 'your-app-password' // Use app-specific password for Gmail
    }
  });
};

// Email templates
const emailTemplates = {
  habitReminder: (userName, habitName, habitDescription) => ({
    subject: `🔔 Habit Reminder: ${habitName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 20px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">🎯 MindTrack Reminder</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 25px; border-radius: 10px; margin-bottom: 20px;">
          <h2 style="color: #333; margin-top: 0;">Hi ${userName}! 👋</h2>
          <p style="color: #666; font-size: 16px; line-height: 1.6;">
            It's time for your habit: <strong style="color: #333;">${habitName}</strong>
          </p>
          ${habitDescription ? `<p style="color: #666; font-size: 14px; font-style: italic;">"${habitDescription}"</p>` : ''}
        </div>
        
        <div style="background: #e3f2fd; padding: 20px; border-radius: 10px; text-align: center; margin-bottom: 20px;">
          <h3 style="color: #1976d2; margin-top: 0;">💪 Keep up the great work!</h3>
          <p style="color: #666; margin-bottom: 0;">
            Consistency is the key to building lasting habits. You've got this! 🌟
          </p>
        </div>
        
        <div style="text-align: center; margin-top: 30px;">
          <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/habits" 
             style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; font-weight: bold; display: inline-block;">
            Track Your Progress →
          </a>
        </div>
        
        <div style="text-align: center; margin-top: 30px; color: #999; font-size: 12px;">
          <p>This is an automated reminder from MindTrack</p>
          <p>To manage your notification preferences, visit your <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/profile">profile settings</a></p>
        </div>
      </div>
    `
  }),

  streakCelebration: (userName, habitName, streakCount) => ({
    subject: `🎉 Amazing! ${streakCount} day streak for ${habitName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #ff6b6b 0%, #feca57 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 20px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">🔥 Streak Celebration!</h1>
        </div>
        
        <div style="background: #fff3cd; padding: 25px; border-radius: 10px; margin-bottom: 20px; border-left: 5px solid #ffc107;">
          <h2 style="color: #856404; margin-top: 0;">Congratulations ${userName}! 🎊</h2>
          <p style="color: #856404; font-size: 18px; margin-bottom: 10px;">
            You've maintained your <strong>${habitName}</strong> habit for <strong>${streakCount} days</strong> in a row!
          </p>
          <p style="color: #856404; font-size: 16px; margin: 0;">
            That's incredible dedication! Keep the momentum going! 💪
          </p>
        </div>
        
        <div style="text-align: center; margin-top: 30px;">
          <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/habits" 
             style="background: #ff6b6b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; font-weight: bold; display: inline-block;">
            View Your Progress →
          </a>
        </div>
      </div>
    `
  })
};

// Send email function
const sendEmail = async (to, template, data) => {
  try {
    const transporter = createTransporter();
    const emailContent = template(data.userName, data.habitName, data.habitDescription, data.streakCount);
    
    const mailOptions = {
      from: `"MindTrack" <${process.env.EMAIL_USER || 'your-email@gmail.com'}>`,
      to: to,
      subject: emailContent.subject,
      html: emailContent.html
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Email sending failed:', error);
    return { success: false, error: error.message };
  }
};

// Send habit reminder
const sendHabitReminder = async (userEmail, userName, habitName, habitDescription) => {
  return await sendEmail(userEmail, emailTemplates.habitReminder, {
    userName,
    habitName,
    habitDescription
  });
};

// Send streak celebration
const sendStreakCelebration = async (userEmail, userName, habitName, streakCount) => {
  return await sendEmail(userEmail, emailTemplates.streakCelebration, {
    userName,
    habitName,
    streakCount
  });
};

module.exports = {
  sendHabitReminder,
  sendStreakCelebration,
  sendEmail
};
