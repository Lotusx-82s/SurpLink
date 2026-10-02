const app = require('../backend/src/app');
const { connectDB } = require('../backend/src/config/db');

module.exports = async (req, res) => {
  try {
    // Ensure database is connected before processing requests in serverless environment
    await connectDB();
  } catch (err) {
    console.error('MongoDB connection failure on Vercel:', err.message);
    // Allow health check endpoint even if DB is down
    if (req.url === '/api/health' || req.url === '/api/health/') {
      return app(req, res);
    }
    return res.status(500).json({
      message: `Database connection failed: ${err.message}. Please check MONGODB_URI and ensure MongoDB Atlas Network Access allows 0.0.0.0/0.`,
    });
  }
  return app(req, res);
};
