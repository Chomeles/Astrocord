import type { APIRoute } from 'astro';
import { db } from '../../../db';
import { serverTable, memberTable } from '../../../db/schema';
import { eq, and } from 'drizzle-orm';

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const serverId = params.id!;
    
    // Check if the user is the owner
    const server = await db.select().from(serverTable).where(eq(serverTable.id, serverId)).get();
    
    if (!server) {
      return new Response('Not Found', { status: 404 });
    }
    
    if (server.ownerId !== locals.user.id && locals.user.role !== 'admin') {
      return new Response('Forbidden', { status: 403 });
    }

    // SQLite with cascade will handle channels/members/messages if configured,
    // but in schema we set references(() => serverTable.id, { onDelete: 'cascade' })
    await db.delete(serverTable).where(eq(serverTable.id, serverId)).run();

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('SERVER_DELETE_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};
