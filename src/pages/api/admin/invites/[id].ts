import type { APIRoute } from 'astro';
import { db } from '../../../../db';
import { inviteTable } from '../../../../db/schema';
import { eq, and } from 'drizzle-orm';

export const DELETE: APIRoute = async ({ params, locals }) => {
  if (!locals.user || locals.user.role !== 'admin') {
    return new Response('Unauthorized', { status: 401 });
  }

  const id = params.id!;

  try {
    const invite = await db.select().from(inviteTable).where(eq(inviteTable.id, id)).get();
    if (!invite) {
      return new Response('Not Found', { status: 404 });
    }

    if (invite.isUsed) {
      return new Response('Cannot delete used invite', { status: 400 });
    }

    await db.delete(inviteTable).where(eq(inviteTable.id, id)).run();
    return new Response(null, { status: 204 });
  } catch (e) {
    return new Response('Internal Server Error', { status: 500 });
  }
};
