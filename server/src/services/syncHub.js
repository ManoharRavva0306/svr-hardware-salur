const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'svr-hardware-dev-secret-key';
const clients = new Set();

function initSyncHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');
    let user = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET);
      } catch {
        user = null;
      }
    }

    const clientMeta = { ws, user };
    clients.add(clientMeta);

    ws.send(JSON.stringify({ type: 'CONNECTED', timestamp: new Date().toISOString() }));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg.type === 'AUTH' && msg.token) {
          clientMeta.user = jwt.verify(msg.token, JWT_SECRET);
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      clients.delete(clientMeta);
    });
  });

  return wss;
}

/**
 * Broadcast real-time invalidation signals so Website and Mobile App stay synced.
 * Enforces role filtering: billing/credit signals NEVER go to staff connections.
 */
function broadcastSync(resource, action = 'updated', target = {}) {
  const payload = JSON.stringify({
    type: 'SYNC_EVENT',
    resource,
    action,
    targetId: target.id || null,
    timestamp: new Date().toISOString(),
  });

  for (const client of clients) {
    if (client.ws.readyState !== 1) continue;

    // Never leak financial/billing sync events to staff or unauthenticated sockets
    if (resource === 'bills' || resource === 'credits') {
      if (!client.user) continue;
      if (client.user.role === 'staff') continue;
      if (client.user.role === 'customer' && target.customerId && client.user.id !== target.customerId) {
        continue;
      }
    }

    if (resource === 'attendance' || resource === 'staff_requests' || resource === 'otp') {
      if (!client.user || client.user.role === 'customer') continue;
    }

    client.ws.send(payload);
  }
}

module.exports = { initSyncHub, broadcastSync };
