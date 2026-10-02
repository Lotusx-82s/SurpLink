const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');

/**
 * GET /api/notifications
 * Retrieve authenticated user's own notifications.
 * Security: Strictly scoped to req.user._id from verified JWT session.
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    // Security check: Block any client attempting to supply a different userId query param
    if (req.query.userId && req.query.userId !== req.user._id.toString()) {
      return res.status(403).json({
        message: 'Security violation: You can only access your own notifications.',
      });
    }

    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const skip = (page - 1) * limit;

    const [notifications, totalCount, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments({ userId: req.user._id }),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      totalCount,
      unreadCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({ message: 'Failed to fetch notifications.' });
  }
});

/**
 * GET /api/notifications/unread-count
 * Fast endpoint for polling unread badge in Navbar.
 */
router.get('/unread-count', requireAuth, async (req, res) => {
  try {
    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });
    return res.status(200).json({ unreadCount });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to count unread notifications.' });
  }
});

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications for the authenticated user as read.
 */
router.patch('/read-all', requireAuth, async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to mark all notifications as read.' });
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Mark an individual notification as read.
 * Security: Must belong to req.user._id.
 */
router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found or access denied.' });
    }

    return res.status(200).json({
      success: true,
      notification,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to mark notification as read.' });
  }
});

/**
 * Explicit Security Guard:
 * Explicitly reject any GET /api/notifications/:otherUserId to avoid leaking user info.
 */
router.get('/:otherUserId', requireAuth, async (req, res) => {
  return res.status(403).json({
    message: 'Security restriction: Accessing notifications by direct user ID path is prohibited. Notifications are private to each authenticated account.',
  });
});

module.exports = router;
