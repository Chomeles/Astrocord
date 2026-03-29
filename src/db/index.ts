import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';

const url = process.env.DB_URL || 'file:/app/data/local.db';
const authToken = process.env.DB_AUTH_TOKEN;

const client = createClient({ 
  url,
  authToken
});

export const db = drizzle(client);
