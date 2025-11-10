# MindTrack Backend API

A comprehensive RESTful API backend for the MindTrack health and habit tracking application. Built with Node.js, Express, and MongoDB.

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [Project Structure](#project-structure)
- [API Endpoints](#api-endpoints)
- [Environment Variables](#environment-variables)
- [Database Models](#database-models)
- [Services](#services)
- [Scripts](#scripts)

## ✨ Features

- **User Authentication**: Secure JWT-based authentication system
- **Habit Tracking**: Create, update, and track daily habits
- **Mood Tracking**: Record and analyze mood patterns
- **Goal Management**: Set and monitor personal goals
- **Analytics**: Comprehensive analytics and insights
- **Social Features**: Share progress and connect with others
- **AI Integration**: AI-powered recommendations and insights
- **Email Reminders**: Automated email reminders for habits
- **Scheduled Tasks**: Background job scheduling with node-cron

## 🛠 Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcryptjs
- **Validation**: express-validator
- **Email Service**: Nodemailer
- **Task Scheduling**: node-cron
- **Date Handling**: moment.js

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v14 or higher)
- **npm** (v6 or higher) or **yarn**
- **MongoDB** (local installation or MongoDB Atlas account)
- **Git**

## 🚀 Installation

1. **Clone the repository** (if not already done):
   ```bash
   git clone <repository-url>
   cd health-habit-project/backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp env.example .env
   ```
   Then edit `.env` with your configuration (see [Configuration](#configuration))

## ⚙️ Configuration

Create a `.env` file in the backend root directory with the following variables:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRE=7d

# Email configuration for habit reminders
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
CLIENT_URL=http://localhost:3000

# AI API (optional)
OPENAI_API_KEY=your_openai_api_key_here
```

### Environment Variables Explained

- `NODE_ENV`: Environment mode (development/production)
- `PORT`: Server port number (default: 5000)
- `MONGO_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT token signing
- `JWT_EXPIRE`: JWT token expiration time
- `EMAIL_USER`: Email address for sending reminders
- `EMAIL_PASS`: Email app password (for Gmail, use App Password)
- `CLIENT_URL`: Frontend application URL
- `OPENAI_API_KEY`: OpenAI API key for AI features (optional)

## 🏃 Running the Application

### Development Mode

Run the server with auto-reload using nodemon:

```bash
npm run dev
```

### Production Mode

Run the server in production mode:

```bash
npm start
```

The server will start on `http://localhost:5000` (or the port specified in your `.env` file).

### Health Check

Verify the server is running by visiting:
```
GET http://localhost:5000/api/health
```

## 📁 Project Structure

```
backend/
├── middleware/
│   └── auth.js              # JWT authentication middleware
├── models/
│   ├── User.js              # User model
│   ├── Habit.js             # Habit model
│   ├── Mood.js              # Mood model
│   └── Goal.js              # Goal model
├── routes/
│   ├── auth.js              # Authentication routes
│   ├── habits.js            # Habit management routes
│   ├── moods.js             # Mood tracking routes
│   ├── goals.js             # Goal management routes
│   ├── analytics.js         # Analytics routes
│   ├── social.js            # Social features routes
│   └── ai.js                # AI integration routes
├── services/
│   ├── emailService.js      # Email sending service
│   └── reminderScheduler.js # Scheduled reminder service
├── server.js                # Main server file
├── package.json             # Dependencies and scripts
├── env.example              # Environment variables template
└── README.md                # This file
```

## 🔌 API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user profile
- `PUT /api/auth/profile` - Update user profile

### Habits (`/api/habits`)
- `GET /api/habits` - Get all habits for current user
- `POST /api/habits` - Create a new habit
- `GET /api/habits/:id` - Get a specific habit
- `PUT /api/habits/:id` - Update a habit
- `DELETE /api/habits/:id` - Delete a habit
- `POST /api/habits/:id/complete` - Mark habit as complete

### Moods (`/api/moods`)
- `GET /api/moods` - Get all mood entries for current user
- `POST /api/moods` - Create a new mood entry
- `GET /api/moods/:id` - Get a specific mood entry
- `PUT /api/moods/:id` - Update a mood entry
- `DELETE /api/moods/:id` - Delete a mood entry

### Goals (`/api/goals`)
- `GET /api/goals` - Get all goals for current user
- `POST /api/goals` - Create a new goal
- `GET /api/goals/:id` - Get a specific goal
- `PUT /api/goals/:id` - Update a goal
- `DELETE /api/goals/:id` - Delete a goal

### Analytics (`/api/analytics`)
- `GET /api/analytics/overview` - Get analytics overview
- `GET /api/analytics/habits` - Get habit analytics
- `GET /api/analytics/moods` - Get mood analytics
- `GET /api/analytics/goals` - Get goal analytics

### Social (`/api/social`)
- `GET /api/social/leaderboard` - Get leaderboard
- `GET /api/social/friends` - Get friends list
- `POST /api/social/share` - Share progress

### AI (`/api/ai`)
- `POST /api/ai/insights` - Get AI-powered insights
- `POST /api/ai/recommendations` - Get personalized recommendations

### Health Check
- `GET /api/health` - Server health check

## 🗄️ Database Models

### User Model
- User authentication and profile information
- Password hashing with bcryptjs
- JWT token generation

### Habit Model
- Habit name, description, frequency
- Completion tracking
- Streak counting

### Mood Model
- Mood rating and notes
- Date tracking
- Mood patterns

### Goal Model
- Goal title, description, target date
- Progress tracking
- Status management

## 🔧 Services

### Email Service
- Sends habit reminder emails
- Configurable email templates
- Uses Nodemailer for email delivery

### Reminder Scheduler
- Automated reminder scheduling
- Uses node-cron for task scheduling
- Sends email reminders at configured times

## 📜 Scripts

- `npm start` - Start the server in production mode
- `npm run dev` - Start the server in development mode with auto-reload

## 🔒 Security

- Passwords are hashed using bcryptjs
- JWT tokens for secure authentication
- CORS enabled for cross-origin requests
- Input validation using express-validator
- Environment variables for sensitive data

## 🐛 Troubleshooting

### MongoDB Connection Issues
- Verify your `MONGO_URI` in `.env` is correct
- Ensure MongoDB is running (if using local instance)
- Check network connectivity for MongoDB Atlas

### Email Service Issues
- For Gmail, use App Password instead of regular password
- Verify `EMAIL_USER` and `EMAIL_PASS` are correct
- Check firewall settings for email ports

### Port Already in Use
- Change the `PORT` in `.env` file
- Or stop the process using the port

## 📝 Notes

- The server uses MongoDB Atlas by default (as configured in `server.js`)
- Email reminders require proper email configuration
- AI features are optional and require OpenAI API key
- All routes except `/api/auth/register` and `/api/auth/login` require authentication

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📄 License

This project is part of the MindTrack application.

