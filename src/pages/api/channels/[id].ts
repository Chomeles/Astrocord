import type { APIRoute } from 'astro';
import { db } from '../../../db';
import { channelTable, serverTable, memberTable } from '../../../db/schema';
import { eq, and } from 'drizzle-orm';

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const channelId = params.id!;
    const channel = await db.select().from(channelTable).where(eq(channelTable.id, channelId)).get();
    
    if (!channel) {
      return new Response('Not Found', { status: 404 });
    }

    // Check permissions: Owner of the server or Admin/Mod of the server
    const membership = await db.select().from(memberTable).where(
      and(eq(memberTable.serverId, channel.serverId), eq(memberTable.userId, locals.user.id))
    ).get();

    const isOwner = membership?.role === 'owner';
    const isMod = membership?.role === 'mod';

    if (!isOwner && !isMod && locals.user.role !== 'admin') {
      return new Response('Forbidden', { status: 403 });
    }

    await db.delete(channelTable).where(eq(channelTable.id, channelId)).run();

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('CHANNEL_DELETE_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};
