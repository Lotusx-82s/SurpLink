const app = require('../backend/src/app');
const { connectDB } = require('../backend/src/config/db');

module.exports = async (req, res) => {
  // Ensure database is connected before processing requests in serverless environment
  await connectDB();
  return app(req, res);
};
