import type { APIRoute } from 'astro';
import { db } from '../../../db';
import { userTable } from '../../../db/schema';
import { eq } from 'drizzle-orm';

export const POST: APIRoute = async ({ locals, request }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const { username, avatarUrl, status } = await request.json();

    if (username && (typeof username !== 'string' || username.length < 3)) {
      return new Response('Invalid username', { status: 400 });
    }

    await db.update(userTable)
      .set({
        username: username || undefined,
        avatarUrl: avatarUrl || undefined,
        status: status || undefined,
      })
      .where(eq(userTable.id, locals.user.id))
      .run();

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('USER_UPDATE_ERROR:', e);
    return new Response('Internal Server Error', { status: 500 });
  }
};
