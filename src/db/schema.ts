import { sqliteTable, text, integer, index, primaryKey } from 'drizzle-orm/sqlite-core';

// ── Auth ──────────────────────────────────────────
export const userTable = sqliteTable('user', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  role: text('role', { enum: ['admin', 'user'] }).notNull().default('user'),
  passwordHash: text('password_hash').notNull(),
  avatarUrl: text('avatar_url'),
  status: text('status').default('online'),
  lastSeen: integer('last_seen', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const sessionTable = sqliteTable('session', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => userTable.id),
  expiresAt: integer('expires_at').notNull(),
});

export const inviteTable = sqliteTable('invite', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  createdBy: text('created_by')
    .notNull()
    .references(() => userTable.id),
  isUsed: integer('is_used', { mode: 'boolean' }).notNull().default(false),
  usedBy: text('used_by').references(() => userTable.id),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

// ── Server (Community) ────────────────────────────
export const serverTable = sqliteTable('server', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  iconText: text('icon_text').notNull().default('S'),
  ownerId: text('owner_id')
    .notNull()
    .references(() => userTable.id),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

// ── Channels ──────────────────────────────────────
export const channelTable = sqliteTable('channel', {
  id: text('id').primaryKey(),
  serverId: text('server_id')
    .notNull()
    .references(() => serverTable.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  type: text('type', { enum: ['text', 'voice'] }).notNull().default('text'),
  position: integer('position').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => ({
  serverIdIdx: index('channel_server_id_idx').on(table.serverId),
}));

// ── Messages ──────────────────────────────────────
export const messageTable = sqliteTable('message', {
  id: text('id').primaryKey(),
  channelId: text('channel_id')
    .notNull()
    .references(() => channelTable.id, { onDelete: 'cascade' }),
  authorId: text('author_id')
    .notNull()
    .references(() => userTable.id),
  content: text('content').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  editedAt: integer('edited_at', { mode: 'timestamp_ms' }),
}, (table) => ({
  channelIdIdx: index('message_channel_id_idx').on(table.channelId),
  createdAtIdx: index('message_created_at_idx').on(table.createdAt),
}));

// ── Server Members ────────────────────────────────
export const memberTable = sqliteTable('member', {
  id: text('id').primaryKey(),
  serverId: text('server_id')
    .notNull()
    .references(() => serverTable.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => userTable.id),
  role: text('role', { enum: ['owner', 'mod', 'member'] }).notNull().default('member'),
  joinedAt: integer('joined_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => ({
  serverIdIdx: index('member_server_id_idx').on(table.serverId),
  userIdIdx: index('member_user_id_idx').on(table.userId),
}));

// ── Read Status (Unreads) ──────────────────────────
export const readStatusTable = sqliteTable('read_status', {
  userId: text('user_id')
    .notNull()
    .references(() => userTable.id),
  channelId: text('channel_id')
    .notNull()
    .references(() => channelTable.id, { onDelete: 'cascade' }),
  lastReadAt: integer('last_read_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.channelId] }),
}));
