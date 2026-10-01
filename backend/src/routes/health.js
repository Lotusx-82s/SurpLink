const express = require('express');
const router = express.Router();
const { getDBStatus } = require('../config/db');

router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'FOODLINK API',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: getDBStatus(),
    concept: 'Surplus-food connection and coordination platform',
  });
});

module.exports = router;
