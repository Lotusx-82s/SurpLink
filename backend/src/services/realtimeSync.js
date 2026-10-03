/**
 * Real-Time Synchronization Service for FOODLINK
 * 
 * Manages Server-Sent Events (SSE) connections to synchronize state changes
 * across all connected browsers, tabs, and devices without requiring page refresh.
 *
 * Core Guarantee:
 * - One recipient claims food -> FOOD_CLAIMED event -> Food disappears for all other recipients immediately.
 * - One volunteer accepts request -> VOLUNTEER_REQUEST_ACCEPTED event -> Request disappears for all other volunteers immediately.
 * - Notifications are synchronized instantly.
 */

let nextClientId = 1;
const clients = new Map();

// Periodic keep-alive ping every 25 seconds
const pingInterval = setInterval(() => {
  const pingPayload = `: ping ${Date.now()}\n\n`;
  for (const [clientId, client] of clients.entries()) {
    try {
      client.res.write(pingPayload);
    } catch (err) {
      clients.delete(clientId);
    }
  }
}, 25000);

if (pingInterval.unref) {
  pingInterval.unref();
}

/**
 * Register a new SSE connection for an authenticated user
 */
function addClient(req, res, user) {
  const clientId = nextClientId++;

  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no', // Disable buffering on Nginx / proxies
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Credentials': 'true',
  });

  const clientInfo = {
    id: clientId,
    res,
    userId: user._id ? user._id.toString() : user.id?.toString(),
    role: user.role,
  };

  clients.set(clientId, clientInfo);

  // Send initial handshake
  res.write(
    `data: ${JSON.stringify({
      type: 'CONNECTED',
      clientId,
      userId: clientInfo.userId,
      role: clientInfo.role,
      timestamp: Date.now(),
    })}\n\n`
  );

  // Handle client disconnection
  req.on('close', () => {
    clients.delete(clientId);
  });
}

/**
 * Broadcast event to all connected clients (optionally filtered by predicate)
 */
function broadcast(payload, filterFn = null) {
  const message = `data: ${JSON.stringify(payload)}\n\n`;
  for (const [clientId, client] of clients.entries()) {
    try {
      if (!filterFn || filterFn(client)) {
        client.res.write(message);
      }
    } catch (err) {
      clients.delete(clientId);
    }
  }
}

/**
 * 1. Broadcast food claimed:
 * Informs all recipients and other roles that a surplus food listing is now CLAIMED.
 * All other recipient UIs immediately remove this donation.
 */
function notifyFoodClaimed(donationId, claimingUserId = null) {
  const idStr = donationId ? donationId.toString() : '';
  const claimingUserStr = claimingUserId ? claimingUserId.toString() : '';

  broadcast({
    type: 'FOOD_CLAIMED',
    donationId: idStr,
    claimingUserId: claimingUserStr,
    timestamp: Date.now(),
  });
}

/**
 * 2. Broadcast new food posted:
 * Informs recipient dashboards that new surplus food is available.
 */
function notifyFoodPosted(donationId) {
  const idStr = donationId ? donationId.toString() : '';

  broadcast({
    type: 'FOOD_POSTED',
    donationId: idStr,
    timestamp: Date.now(),
  });
}

/**
 * 3. Broadcast volunteer request accepted:
 * Informs all volunteers that a volunteer request has been claimed/accepted.
 * All other volunteers' available requests lists immediately remove this request.
 */
function notifyVolunteerRequestAccepted(requestId, acceptingVolunteerId = null) {
  const idStr = requestId ? requestId.toString() : '';
  const volIdStr = acceptingVolunteerId ? acceptingVolunteerId.toString() : '';

  broadcast({
    type: 'VOLUNTEER_REQUEST_ACCEPTED',
    requestId: idStr,
    acceptingVolunteerId: volIdStr,
    timestamp: Date.now(),
  });
}

/**
 * 4. Broadcast volunteer request created:
 * Informs eligible volunteers that a new volunteer request is open for pickup.
 */
function notifyVolunteerRequestCreated(requestId, eligibleUserIds = []) {
  const idStr = requestId ? requestId.toString() : '';
  const eligibleStrs = (eligibleUserIds || []).map((id) => (id ? id.toString() : ''));

  broadcast({
    type: 'VOLUNTEER_REQUEST_CREATED',
    requestId: idStr,
    eligibleUserIds: eligibleStrs,
    timestamp: Date.now(),
  });
}

/**
 * 5. Broadcast notification updates:
 * Alerts users that their notification count / list has changed.
 */
function notifyNotificationUpdate(targetUserIds = null) {
  let targetStrs = null;
  if (Array.isArray(targetUserIds)) {
    targetStrs = targetUserIds.map((id) => (id ? id.toString() : ''));
  } else if (targetUserIds) {
    targetStrs = [targetUserIds.toString()];
  }

  broadcast(
    {
      type: 'NOTIFICATION_UPDATE',
      targetUserIds: targetStrs,
      timestamp: Date.now(),
    },
    targetStrs
      ? (client) => targetStrs.includes(client.userId)
      : null
  );
}

/**
 * Get active connection stats (for health check / monitoring)
 */
function getConnectedClientsCount() {
  return clients.size;
}

module.exports = {
  addClient,
  broadcast,
  notifyFoodClaimed,
  notifyFoodPosted,
  notifyVolunteerRequestAccepted,
  notifyVolunteerRequestCreated,
  notifyNotificationUpdate,
  getConnectedClientsCount,
};
