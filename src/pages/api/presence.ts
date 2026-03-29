import type { APIRoute } from 'astro';
import { redis } from '../../db/redis';

export const GET: APIRoute = async ({ locals }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const now = Date.now();
    const activeThreshold = now - 60000; // 60 seconds
    
    // Get all users who have been seen in the last 60 seconds
    const onlineUsers = await redis.zrangebyscore('online_users', activeThreshold, '+inf');
    
    // Get voice channel states
    const voiceUserChannels = await redis.hgetall('voice_user_channels');
    const voiceUserUsernames = await redis.hgetall('voice_user_usernames');
    
    const voiceParticipants: Record<string, { userId: string, username: string }[]> = {};
    for (const [userId, channelId] of Object.entries(voiceUserChannels)) {
      if (!voiceParticipants[channelId]) voiceParticipants[channelId] = [];
      voiceParticipants[channelId].push({
        userId,
        username: voiceUserUsernames[userId] || 'Unknown'
      });
    }

    return new Response(JSON.stringify({
      onlineUsers,
      voiceParticipants
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Presence Fetch Error:', err);
    return new Response('Internal Server Error', { status: 500 });
  }
};
