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
const qrRouter = require('./routes/qr');
const syncRouter = require('./routes/sync');

const app = express();

// Connect to MongoDB Atlas (safe fallback if MONGODB_URI missing)
connectDB();

// Middleware - Production hardened CORS
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://surplink.vercel.app',
].filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true; // Same-origin, server-to-server, or mobile requests
  if (allowedOrigins.includes(origin)) return true;
  // Allow Capacitor mobile app origins
  if (origin === 'https://localhost' || origin === 'capacitor://localhost' || origin === 'http://localhost') {
    return true;
  }
  // Allow official Vercel preview deployments for this project
  if (/^https:\/\/surplink(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  // Allow localhost only in non-production environments
  if (process.env.NODE_ENV !== 'production') {
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return true;
    }
  }
  return false;
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Blocked by CORS policy: origin not allowed'));
    },
    credentials: true,
  })
);
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rate limiting - basic protection with higher threshold and sync exclusion
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/sync'),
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
app.use('/api/qr', qrRouter);
app.use('/api/sync', syncRouter);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: `API endpoint '${req.method} ${req.originalUrl}' does not exist.`,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (err.message && err.message.includes('CORS')) {
    return res.status(403).json({ message: err.message });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID format.' });
  }
  console.error('[SERVER ERROR]', err);
  const safeMessage = process.env.NODE_ENV === 'production' && !err.status
    ? 'Internal Server Error'
    : (err.message || 'Internal Server Error');
  res.status(err.status || 500).json({ message: safeMessage });
});

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`FOODLINK backend listening on port ${PORT}`);
  });
}

module.exports = app;
