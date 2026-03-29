import { db } from './index';
import { userTable, serverTable, channelTable, memberTable } from './schema';
import { eq } from 'drizzle-orm';
import { Argon2id } from 'oslo/password';
import { randomUUID } from 'node:crypto';

async function seed() {
  // 1. Admin user
  const adminExists = await db.select().from(userTable).where(eq(userTable.username, 'Shaqqo')).get();
  
  let adminId: string;

  if (!adminExists) {
    adminId = randomUUID();
    const hashedPassword = await new Argon2id().hash('QWE123ewq---');
    await db.insert(userTable).values({
      id: adminId,
      username: 'Shaqqo',
      passwordHash: hashedPassword,
      role: 'admin',
      createdAt: new Date(),
    }).run();
    console.log('✅ Admin user Shaqqo created.');
  } else {
    adminId = adminExists.id;
    console.log('ℹ️ Admin user already exists.');
  }

  // 2. Default server
  const serverExists = await db.select().from(serverTable).get();

  if (!serverExists) {
    const serverId = randomUUID();
    await db.insert(serverTable).values({
      id: serverId,
      name: 'Astrocord',
      iconText: 'A',
      ownerId: adminId,
      createdAt: new Date(),
    }).run();

    // Add admin as owner member
    await db.insert(memberTable).values({
      id: randomUUID(),
      serverId,
      userId: adminId,
      role: 'owner',
      joinedAt: new Date(),
    }).run();

    // Default channels
    const channels = [
      { name: 'allgemein', type: 'text', position: 0 },
      { name: 'offtopic', type: 'text', position: 1 },
      { name: 'ankündigungen', type: 'text', position: 2 },
      { name: 'Lounge', type: 'voice', position: 3 },
    ];

    for (const ch of channels) {
      await db.insert(channelTable).values({
        id: randomUUID(),
        serverId,
        name: ch.name,
        type: ch.type as 'text' | 'voice',
        position: ch.position,
        createdAt: new Date(),
      }).run();
    }

    console.log('✅ Default server "Astrocord" with channels created.');
  } else {
    console.log('ℹ️ Server already exists.');
  }
}

seed().catch(err => {
  console.error("Failed to seed database", err);
  process.exit(1);
});
