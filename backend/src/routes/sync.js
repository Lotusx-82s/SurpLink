const express = require('express');
const router = express.Router();
const realtimeSync = require('../services/realtimeSync');
const { requireAuth } = require('../middleware/auth');

/**
 * GET /api/sync/events
 * Real-time event stream via Server-Sent Events (SSE).
 * Automatically delivers instantaneous updates for:
 * - FOOD_CLAIMED
 * - FOOD_POSTED
 * - VOLUNTEER_REQUEST_ACCEPTED
 * - VOLUNTEER_REQUEST_CREATED
 * - NOTIFICATION_UPDATE
 */
router.get('/events', requireAuth, (req, res) => {
  realtimeSync.addClient(req, res, req.user);
});

/**
 * GET /api/sync/status
 * Health status of synchronization gateway
 */
router.get('/status', (req, res) => {
  res.status(200).json({
    success: true,
    activeConnections: realtimeSync.getConnectedClientsCount(),
    timestamp: Date.now(),
  });
});

module.exports = router;
