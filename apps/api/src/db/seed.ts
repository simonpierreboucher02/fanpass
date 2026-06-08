import * as bcrypt from 'bcryptjs';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Seeds a demo creator (@johncreator / password "password123") with three
 * tiers and a couple of posts. Idempotent-ish: safe to run on a fresh DB.
 */
async function main() {
  const url =
    process.env.DATABASE_URL ??
    'postgres://fanpass:fanpass@localhost:5432/fanpass';
  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema, casing: 'snake_case' });

  const passwordHash = await bcrypt.hash('password123', 12);

  const [user] = await db
    .insert(schema.users)
    .values({
      username: 'johncreator',
      passwordHash,
      role: 'creator',
      displayName: 'John Creator',
      walletAddress: '0x1111111111111111111111111111111111111111',
    })
    .returning();

  const [creator] = await db
    .insert(schema.creators)
    .values({
      userId: user.id,
      bio: 'Independent creator monetizing with USDC on FanPass.dev.',
      walletAddress: '0x1111111111111111111111111111111111111111',
      socialLinks: JSON.stringify({ twitter: 'https://x.com/johncreator' }),
    })
    .returning();

  await db.insert(schema.membershipTiers).values([
    {
      creatorId: creator.id,
      name: 'Supporter',
      description: 'Support my work',
      monthlyPriceUsdc: '5.000000',
      benefits: JSON.stringify(['Exclusive posts']),
    },
    {
      creatorId: creator.id,
      name: 'Premium',
      description: 'Premium membership',
      monthlyPriceUsdc: '15.000000',
      benefits: JSON.stringify(['Premium content', 'Early access']),
    },
    {
      creatorId: creator.id,
      name: 'VIP',
      description: 'VIP membership',
      monthlyPriceUsdc: '50.000000',
      benefits: JSON.stringify(['Direct messaging', 'Special content', 'Community access']),
    },
  ]);

  await db.insert(schema.posts).values({
    creatorId: creator.id,
    title: 'Welcome to my FanPass!',
    content: 'This is a public post anyone can read.',
    type: 'markdown',
    visibility: 'public',
    publishedAt: new Date(),
  });

  console.log('Seed complete. Login: johncreator / password123');
  await client.end();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
