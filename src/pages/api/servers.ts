import type { APIRoute } from 'astro';
import { db } from '../../db';
import { serverTable, memberTable, channelTable } from '../../db/schema';
import { randomUUID } from 'node:crypto';

export const POST: APIRoute = async ({ locals, request }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const { name, iconText } = await request.json();

    if (!name || typeof name !== 'string' || name.length < 2) {
      return new Response('Invalid server name', { status: 400 });
    }

    const serverId = randomUUID();
    const now = new Date();

    // 1. Create Server
    await db.insert(serverTable).values({
      id: serverId,
      name,
      iconText: iconText || name.charAt(0).toUpperCase(),
      ownerId: locals.user.id,
      createdAt: now,
    }).run();

    // 2. Add creator as owner member
    await db.insert(memberTable).values({
      id: randomUUID(),
      serverId,
      userId: locals.user.id,
      role: 'owner',
      joinedAt: now,
    }).run();

    // 3. Create default channel
    const channelId = randomUUID();
    await db.insert(channelTable).values({
      id: channelId,
      serverId,
      name: 'allgemein',
      type: 'text',
      position: 0,
      createdAt: now,
    }).run();

    return new Response(JSON.stringify({ id: serverId, firstChannelId: channelId }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('SERVER_CREATE_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};
