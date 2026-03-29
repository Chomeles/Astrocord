import * as http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { parse } from 'cookie';
import Redis from 'ioredis';
import { lucia } from './core/auth/lucia';
import { logger } from './core/logger';
import { env } from './core/env';
import { db } from './db';
import { userTable } from './db/schema';
import { eq } from 'drizzle-orm';
import { handler as ssrHandler } from '../dist/server/entry.mjs';

const PORT = env.PORT;
const REDIS_URL = env.REDIS_URL;

// Redis clients for Pub/Sub
const pub = new Redis(REDIS_URL);
const sub = new Redis(REDIS_URL);

// Local map to track WebSockets connected to this specific instance
const localBridge = new Map<string, Set<WebSocket>>();

// Subscribe to channel and presence updates from Redis
sub.subscribe('channel_updates', 'presence_updates');
sub.on('message', (channel, message) => {
  try {
    if (channel === 'channel_updates') {
      const { channelId, data } = JSON.parse(message);
      
      // Send full message to channel participants
      const clients = localBridge.get(channelId);
      if (clients) {
        const payload = JSON.stringify(data);
        clients.forEach((client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        });
      }

      // Send lightweight alert to EVERYONE for unread dots
      if (data.type === 'message') {
        const alert = JSON.stringify({ type: 'message_alert', channelId });
        wss.clients.forEach((client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(alert);
          }
        });
      }
    }

    if (channel === 'presence_updates') {
      const data = JSON.parse(message);
      const payload = JSON.stringify(data);
      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(payload);
        }
      });
    }
  } catch (e) {
    logger.error('Redis PubSub Error:', e);
  }
});

// Periodic cleanup of stale presence
const presenceCleanupInterval = setInterval(async () => {
  const now = Date.now();
  const staleThreshold = now - 60000; // 60 seconds

  try {
    const staleUsers = await pub.zrangebyscore('online_users', 0, staleThreshold);
    
    if (staleUsers.length > 0) {
      await pub.zremrangebyscore('online_users', 0, staleThreshold);
      
      for (const userId of staleUsers) {
        pub.publish('presence_updates', JSON.stringify({
          type: 'presence',
          userId,
          status: 'offline'
        }));
      }
      logger.info('Cleaned up stale presence records', { count: staleUsers.length });
    }
  } catch (e) {
    logger.error('Presence Cleanup Error:', e);
  }
}, 30000);

// Bridge to allow Astro API routes to trigger WebSocket broadcasts via Redis
(globalThis as any).broadcastToChannel = (channelId: string, data: any) => {
  pub.publish('channel_updates', JSON.stringify({ channelId, data }));
};

const server = http.createServer(ssrHandler);
const wss = new WebSocketServer({ server });

// WS Ping/Pong to prune dead connections
const pingInterval = setInterval(() => {
  wss.clients.forEach((ws: any) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('connection', async (ws: any, req) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  const cookies = parse(req.headers.cookie || '');
  const sessionId = cookies[lucia.sessionCookieName];

  if (!sessionId) {
    ws.close(1008, 'Unauthorized');
    return;
  }

  const { session, user } = await lucia.validateSession(sessionId);
  if (!session) {
    ws.close(1008, 'Unauthorized');
    return;
  }

  const updatePresence = async (status: 'online' | 'offline') => {
    const now = Date.now();
    try {
      if (status === 'online') {
        await pub.zadd('online_users', now, user.id);
        // Update DB lastSeen
        await db.update(userTable).set({ lastSeen: new Date() }).where(eq(userTable.id, user.id)).run();
      } else {
        await pub.zrem('online_users', user.id);
        // Also cleanup voice presence if user goes offline
        const channelId = await pub.hget('voice_user_channels', user.id);
        if (channelId) {
          await pub.hdel('voice_user_channels', user.id);
          await pub.hdel('voice_user_usernames', user.id);
          pub.publish('presence_updates', JSON.stringify({
            type: 'voice_presence',
            action: 'leave',
            userId: user.id,
            channelId
          }));
        }
      }
      
      pub.publish('presence_updates', JSON.stringify({
        type: 'presence',
        userId: user.id,
        username: user.username,
        status
      }));
    } catch (e) {
      logger.error('Presence Update Error:', e);
    }
  };

  await updatePresence('online');

  let currentChannelId: string | null = null;

  ws.on('message', async (rawData: Buffer) => {
    try {
      const data = JSON.parse(rawData.toString());

      if (data.type === 'heartbeat') {
        await pub.zadd('online_users', Date.now(), user.id);
        return;
      }

      if (data.type === 'join') {
        const { channelId } = data;
        if (currentChannelId) {
          localBridge.get(currentChannelId)?.delete(ws);
        }
        currentChannelId = channelId;
        if (!localBridge.has(channelId)) localBridge.set(channelId, new Set());
        localBridge.get(channelId)!.add(ws);
      }

      if (data.type === 'typing') {
        if (currentChannelId) {
          pub.publish('channel_updates', JSON.stringify({
            channelId: currentChannelId,
            data: {
              type: 'typing',
              authorId: user.id,
              authorName: user.username,
              isTyping: data.isTyping
            }
          }));
        }
      }

      if (data.type === 'voice_enter') {
        const { channelId } = data;
        await pub.hset('voice_user_channels', user.id, channelId);
        await pub.hset('voice_user_usernames', user.id, user.username);
        pub.publish('presence_updates', JSON.stringify({
          type: 'voice_presence',
          action: 'join',
          userId: user.id,
          username: user.username,
          channelId
        }));
        logger.info('User entered voice channel', { userId: user.id, channelId });
      }

      if (data.type === 'voice_exit') {
        const channelId = await pub.hget('voice_user_channels', user.id);
        if (channelId) {
          await pub.hdel('voice_user_channels', user.id);
          await pub.hdel('voice_user_usernames', user.id);
          pub.publish('presence_updates', JSON.stringify({
            type: 'voice_presence',
            action: 'leave',
            userId: user.id,
            channelId
          }));
          logger.info('User left voice channel', { userId: user.id, channelId });
        }
      }

      if (data.type === 'voice_speaking') {
        // Broadcast who is speaking
        pub.publish('presence_updates', JSON.stringify({
          type: 'voice_speaking',
          userId: user.id,
          isSpeaking: data.isSpeaking
        }));
      }
    } catch (e) {
      logger.error('WS Message Handler Error:', e);
    }
  });

  ws.on('close', async () => {
    if (currentChannelId) {
      localBridge.get(currentChannelId)?.delete(ws);
    }
    
    // Cleanup voice presence on close
    try {
      const vcId = await pub.hget('voice_user_channels', user.id);
      if (vcId) {
        await pub.hdel('voice_user_channels', user.id);
        await pub.hdel('voice_user_usernames', user.id);
        pub.publish('presence_updates', JSON.stringify({
          type: 'voice_presence',
          action: 'leave',
          userId: user.id,
          channelId: vcId
        }));
      }
    } catch (e) {
      logger.error('VC Cleanup Error on close:', e);
    }

    updatePresence('offline');
  });

  ws.send(JSON.stringify({ type: 'connected' }));
});

// GRACEFUL SHUTDOWN
const shutdown = async () => {
  logger.info('Shutting down server...');
  clearInterval(pingInterval);
  clearInterval(presenceCleanupInterval);
  
  wss.close(() => {
    logger.info('WebSocket server closed.');
    server.close(() => {
      logger.info('HTTP server closed.');
      pub.quit();
      sub.quit();
      process.exit(0);
    });
  });

  // Force shutdown after 10s
  setTimeout(() => {
    logger.error('Forcefully exiting...');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

server.listen(PORT, () => {
  logger.info(`🚀 Production Server listening on http://0.0.0.0:${PORT}`);
});
