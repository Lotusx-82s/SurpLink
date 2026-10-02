require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const { connectDB } = require('./config/db');

const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const donationsRouter = require('./routes/donations');
const claimsRouter = require('./routes/claims');
const collectionsRouter = require('./routes/collections');
const analyticsRouter = require('./routes/analytics');
const notificationsRouter = require('./routes/notifications');
const adminRouter = require('./routes/admin');
const recipientsRouter = require('./routes/recipients');
const leaderboardRouter = require('./routes/leaderboard');
const volunteerRequestsRouter = require('./routes/volunteerRequests');
const volunteerRouter = require('./routes/volunteer');

const app = express();

// Connect to MongoDB Atlas (safe fallback if MONGODB_URI missing)
connectDB();

// Middleware
const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, or same-origin)
      if (!origin) return callback(null, true);
      if (
        origin === allowedOrigin ||
        origin.startsWith('http://localhost:') ||
        origin.endsWith('.vercel.app')
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rate limiting - basic protection
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

// Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/donations', donationsRouter);
app.use('/api/claims', claimsRouter);
app.use('/api/collections', collectionsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/recipients', recipientsRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/volunteer-requests', volunteerRequestsRouter);
app.use('/api/volunteer', volunteerRouter);

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`FOODLINK backend listening on port ${PORT}`);
  });
}

module.exports = app;
