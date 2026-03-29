import { defineMiddleware, sequence } from 'astro:middleware';
import { lucia } from './core/auth/lucia';
import { isRateLimited } from './core/limiter';
import { logger } from './core/logger';

/**
 * SECURITY HEADERS MIDDLEWARE
 */
const securityMiddleware = defineMiddleware(async (context, next) => {
  const response = await next();
  
  // Set security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Strict-Transport-Security (Production Only)
  if (import.meta.env.PROD) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  return response;
});

/**
 * AUTH & CSRF MIDDLEWARE
 */
const authMiddleware = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);
  
  // CSRF Check for state-mutating requests
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(context.request.method)) {
    const origin = context.request.headers.get('origin');
    const host = context.request.headers.get('host');
    
    // Simple CSRF check: Origin must match Host
    if (!origin || !host || !origin.includes(host)) {
      logger.warn('CSRF attack blocked', { method: context.request.method, path: url.pathname, origin });
      return new Response('Forbidden: Invalid Origin', { status: 403 });
    }
  }

  // Allow static assets
  if (url.pathname.startsWith('/_astro/')) {
    return next();
  }

  // Sitepass check
  if (url.pathname !== '/sitepass') {
    const sitepass = context.cookies.get('sitepass')?.value;
    const expectedPass = import.meta.env.SITE_PASS || process.env.SITE_PASS || '1234-';
    if (sitepass !== expectedPass) {
      return context.redirect('/sitepass');
    }
  }

  // Session handling
  const sessionId = context.cookies.get(lucia.sessionCookieName)?.value ?? null;
  if (!sessionId) {
    context.locals.user = null;
    context.locals.session = null;
    return next();
  }

  const { session, user } = await lucia.validateSession(sessionId);
  if (session && session.fresh) {
    const sessionCookie = lucia.createSessionCookie(session.id);
    context.cookies.set(sessionCookie.name, sessionCookie.value, sessionCookie.attributes);
  }
  if (!session) {
    const sessionCookie = lucia.createBlankSessionCookie();
    context.cookies.set(sessionCookie.name, sessionCookie.value, sessionCookie.attributes);
  }
  
  context.locals.session = session;
  context.locals.user = user;

  return next();
});

/**
 * RATE LIMIT MIDDLEWARE
 */
const rateLimitMiddleware = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);
  const clientKey = context.locals.user?.id || context.clientAddress;

  // 1. Auth Rate Limiting (very strict)
  if (url.pathname.startsWith('/api/auth/')) {
    const limited = await isRateLimited(`auth:${clientKey}`, 10, 60); // 10 attempts per minute
    if (limited) {
      logger.warn('Auth rate limit hit', { userId: context.locals.user?.id, ip: context.clientAddress });
      return new Response(JSON.stringify({ error: 'Zu viele Login-Versuche. Bitte warte eine Minute.' }), { 
        status: 429, headers: { 'Content-Type': 'application/json' } 
      });
    }
  }

  // 2. API Global Rate Limiting (POST/PATCH/DELETE)
  if (url.pathname.startsWith('/api/') && ['POST', 'PATCH', 'DELETE'].includes(context.request.method)) {
    const limited = await isRateLimited(`api:${clientKey}`, 10, 10); // 10 requests per 10 seconds
    if (limited) {
      logger.warn('API rate limit hit', { userId: context.locals.user?.id, ip: context.clientAddress, path: url.pathname });
      return new Response(JSON.stringify({ error: 'Zu viele Anfragen. Bitte schalte einen Gang runter.' }), { 
        status: 429, headers: { 'Content-Type': 'application/json' } 
      });
    }
  }

  return next();
});

export const onRequest = sequence(securityMiddleware, authMiddleware, rateLimitMiddleware);
