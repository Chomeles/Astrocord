import { db } from '../db';
import { memberTable, channelTable } from '../db/schema';
import { and, eq } from 'drizzle-orm';

/**
 * Checks if a user has access to a specific channel by verifying
 * their membership in the server that owns the channel.
 */
export async function checkChannelAccess(userId: string, channelId: string): Promise<boolean> {
  // 1. Get the serverId for the channel
  const channel = await db
    .select({ serverId: channelTable.serverId })
    .from(channelTable)
    .where(eq(channelTable.id, channelId))
    .get();

  if (!channel) return false;

  // 2. Check if the user is a member of that server
  const membership = await db
    .select()
    .from(memberTable)
    .where(
      and(
        eq(memberTable.serverId, channel.serverId),
        eq(memberTable.userId, userId)
      )
    )
    .get();

  return !!membership;
}

/**
 * Checks if a user is a member of a specific server.
 */
export async function checkServerAccess(userId: string, serverId: string): Promise<boolean> {
  const membership = await db
    .select()
    .from(memberTable)
    .where(
      and(
        eq(memberTable.serverId, serverId),
        eq(memberTable.userId, userId)
      )
    )
    .get();

  return !!membership;
}
