import type { APIRoute } from 'astro';
import { db } from '../../db';
import { channelTable, memberTable } from '../../db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

export const POST: APIRoute = async ({ locals, request }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const { name, type, serverId } = await request.json();

    if (!name || !serverId || !['text', 'voice'].includes(type)) {
      return new Response('Invalid data', { status: 400 });
    }

    // Check if user has permission (owner or mod)
    const membership = await db
      .select()
      .from(memberTable)
      .where(
        and(
          eq(memberTable.serverId, serverId),
          eq(memberTable.userId, locals.user.id)
        )
      )
      .get();

    if (!membership || !['owner', 'mod'].includes(membership.role)) {
      return new Response('Forbidden', { status: 403 });
    }

    // Get max position to append
    const lastChannel = await db
      .select({ pos: channelTable.position })
      .from(channelTable)
      .where(eq(channelTable.serverId, serverId))
      .orderBy(sql`${channelTable.position} DESC`)
      .limit(1)
      .get();

    const newPos = (lastChannel?.pos ?? -1) + 1;
    const channelId = randomUUID();

    await db.insert(channelTable).values({
      id: channelId,
      serverId,
      name: name.toLowerCase().replace(/\s+/g, '-'),
      type,
      position: newPos,
      createdAt: new Date(),
    }).run();

    return new Response(JSON.stringify({ id: channelId, name, type }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('CHANNEL_CREATE_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};
