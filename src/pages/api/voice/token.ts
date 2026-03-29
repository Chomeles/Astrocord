import type { APIRoute } from 'astro';
import { AccessToken } from 'livekit-server-sdk';

export const GET: APIRoute = async ({ locals, url }) => {
  if (!locals.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const channelId = url.searchParams.get('channelId');
  if (!channelId) {
    return new Response('Missing channelId', { status: 400 });
  }

  // PERMISSION CHECK
  const { checkChannelAccess } = await import('../../../core/permissions');
  const hasAccess = await checkChannelAccess(locals.user.id, channelId);
  if (!hasAccess) {
    return new Response('Forbidden', { status: 403 });
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!apiKey || !apiSecret) {
    return new Response('LiveKit not configured', { status: 500 });
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: locals.user.id,
    name: locals.user.username,
  });

  at.addGrant({
    roomJoin: true,
    room: channelId,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return new Response(JSON.stringify({ token: await at.toJwt() }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
