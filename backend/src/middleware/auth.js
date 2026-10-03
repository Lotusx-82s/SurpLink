const jwt = require('jsonwebtoken');
const User = require('../models/User');

const requireAuth = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. No token provided.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'foodlink_dev_fallback_secret');

    // Always fetch fresh user from database to ensure up-to-date role and permissions
    const user = await User.findById(decoded.userId).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'User not found or session invalid.' });
    }

    if (user.accountStatus === 'SUSPENDED') {
      return res.status(403).json({ message: 'User account has been suspended.' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'foodlink_dev_fallback_secret');
      const user = await User.findById(decoded.userId).select('-passwordHash');
      if (user && user.accountStatus !== 'SUSPENDED') {
        req.user = user;
      }
    }
  } catch (error) {
    // Non-blocking for optional auth
  }
  next();
};

module.exports = { requireAuth, optionalAuth };
