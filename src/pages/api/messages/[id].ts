import type { APIRoute } from 'astro';
import { db } from '../../../db';
import { messageTable, userTable, readStatusTable } from '../../../db/schema';
import { eq, and, sql, desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { checkChannelAccess } from '../../../core/permissions';
import { z } from 'zod';

const MessageSchema = z.object({
  content: z.string().min(1).max(2000),
});

// GET /api/messages/[channelId]
export const GET: APIRoute = async ({ params, locals, request }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const channelId = params.id!;
  const url = new URL(request.url);
  const before = url.searchParams.get('before');
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);

  // PERMISSION CHECK
  const hasAccess = await checkChannelAccess(locals.user.id, channelId);
  if (!hasAccess) {
    return new Response('Forbidden', { status: 403 });
  }

  const query = db
    .select({
      id: messageTable.id,
      content: messageTable.content,
      authorId: messageTable.authorId,
      authorName: userTable.username,
      createdAt: messageTable.createdAt,
      editedAt: messageTable.editedAt,
    })
    .from(messageTable)
    .innerJoin(userTable, eq(messageTable.authorId, userTable.id))
    .where(
      before 
        ? and(eq(messageTable.channelId, channelId), sql`${messageTable.createdAt} < ${new Date(before).getTime()}`)
        : eq(messageTable.channelId, channelId)
    )
    .orderBy(desc(messageTable.createdAt))
    .limit(limit);

  const messages = await query.all();
  
  // Update read status (async)
  if (!before) {
    db.insert(readStatusTable)
      .values({
        userId: locals.user.id,
        channelId,
        lastReadAt: new Date()
      })
      .onConflictDoUpdate({
        target: [readStatusTable.userId, readStatusTable.channelId],
        set: { lastReadAt: new Date() }
      })
      .run();
  }

  // Return in chronological order for the frontend
  const chronological = [...messages].reverse();

  return new Response(JSON.stringify(chronological), {
    headers: { 'Content-Type': 'application/json' },
  });
};

// POST /api/messages/[channelId]
export const POST: APIRoute = async ({ params, locals, request }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const channelId = params.id!;

  // PERMISSION CHECK
  const hasAccess = await checkChannelAccess(locals.user.id, channelId);
  if (!hasAccess) {
    return new Response('Forbidden', { status: 403 });
  }

  try {
    const rawBody = await request.json();
    const result = MessageSchema.safeParse(rawBody);

    if (!result.success) {
      return new Response(JSON.stringify({ error: result.error.format() }), { status: 400 });
    }

    const { content } = result.data;
    const id = randomUUID();
    const now = new Date();

    await db.insert(messageTable).values({
      id,
      channelId,
      authorId: locals.user.id,
      content,
      createdAt: now,
    }).run();

    const msg = {
      id,
      content,
      authorId: locals.user.id,
      authorName: locals.user.username,
      createdAt: now.toISOString(),
      editedAt: null,
    };

    // BROADCAST TO WEBSOCKET
    if ((globalThis as any).broadcastToChannel) {
      (globalThis as any).broadcastToChannel(channelId, {
        type: 'message',
        ...msg
      });
    }

    return new Response(JSON.stringify(msg), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('MESSAGE_POST_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};

// DELETE /api/messages/[id]
export const DELETE: APIRoute = async ({ params, locals }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const id = params.id!;

  try {
    const message = await db.select().from(messageTable).where(eq(messageTable.id, id)).get();
    if (!message) {
      return new Response('Not Found', { status: 404 });
    }

    // PERMISSION CHECK: Must be author or admin AND have access to the channel's server
    const hasAccess = await checkChannelAccess(locals.user.id, message.channelId);
    const isOwner = message.authorId === locals.user.id;
    const isAdmin = locals.user.role === 'admin';

    if (!hasAccess || (!isOwner && !isAdmin)) {
      return new Response('Forbidden', { status: 403 });
    }

    await db.delete(messageTable).where(eq(messageTable.id, id)).run();

    // Broadcast deletion
    if ((globalThis as any).broadcastToChannel) {
      (globalThis as any).broadcastToChannel(message.channelId, {
        type: 'message_delete',
        id
      });
    }

    return new Response(null, { status: 204 });
  } catch (e) {
    console.error('MESSAGE_DELETE_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};

// PATCH /api/messages/[id]
export const PATCH: APIRoute = async ({ params, locals, request }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const id = params.id!;

  try {
    const message = await db.select().from(messageTable).where(eq(messageTable.id, id)).get();
    if (!message) {
      return new Response('Not Found', { status: 404 });
    }

    // PERMISSION CHECK: Only author can edit, must still have access to the channel
    const hasAccess = await checkChannelAccess(locals.user.id, message.channelId);
    const isOwner = message.authorId === locals.user.id;

    if (!hasAccess || !isOwner) {
      return new Response('Forbidden', { status: 403 });
    }

    const rawBody = await request.json();
    const result = MessageSchema.safeParse(rawBody);

    if (!result.success) {
      return new Response(JSON.stringify({ error: result.error.format() }), { status: 400 });
    }

    const { content } = result.data;
    const now = new Date();

    await db.update(messageTable)
      .set({ content, editedAt: now })
      .where(eq(messageTable.id, id))
      .run();

    const updatedMsg = {
      ...message,
      content,
      editedAt: now.toISOString(),
      createdAt: message.createdAt instanceof Date ? message.createdAt.toISOString() : new Date(message.createdAt).toISOString(),
    };

    // Broadcast update
    if ((globalThis as any).broadcastToChannel) {
      (globalThis as any).broadcastToChannel(message.channelId, {
        type: 'message_update',
        ...updatedMsg
      });
    }

    return new Response(JSON.stringify(updatedMsg), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('MESSAGE_PATCH_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};
