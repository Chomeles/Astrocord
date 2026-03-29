import type { APIRoute } from 'astro';
import { db } from '../../../../db';
import { userTable, sessionTable, memberTable, messageTable } from '../../../../db/schema';
import { eq } from 'drizzle-orm';

export const PATCH: APIRoute = async ({ params, locals, request }) => {
  if (!locals.user || locals.user.role !== 'admin') {
    return new Response('Unauthorized', { status: 401 });
  }

  const userId = params.id!;
  if (userId === locals.user.id) {
    return new Response('Cannot change your own role', { status: 400 });
  }

  try {
    const { role } = await request.json();
    if (role !== 'admin' && role !== 'user') {
      return new Response('Invalid role', { status: 400 });
    }

    await db.update(userTable).set({ role }).where(eq(userTable.id, userId)).run();
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (e) {
    return new Response('Internal Server Error', { status: 500 });
  }
};

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (!locals.user || locals.user.role !== 'admin') {
    return new Response('Unauthorized', { status: 401 });
  }

  const userId = params.id!;
  if (userId === locals.user.id) {
    return new Response('Cannot delete your own account via admin panel', { status: 400 });
  }

  try {
    // Cascade delete manually or rely on DB cascade (if configured)
    // Here we ensure cleanup
    await db.delete(sessionTable).where(eq(sessionTable.userId, userId)).run();
    await db.delete(memberTable).where(eq(memberTable.userId, userId)).run();
    await db.delete(messageTable).where(eq(messageTable.authorId, userId)).run();
    await db.delete(userTable).where(eq(userTable.id, userId)).run();

    return new Response(null, { status: 204 });
  } catch (e) {
    return new Response('Internal Server Error', { status: 500 });
  }
};
