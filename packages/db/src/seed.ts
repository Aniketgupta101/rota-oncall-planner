import { eq, sql } from 'drizzle-orm';
import { createDatabase } from './client.ts';
import { migrate } from './migrate.ts';
import { ids } from './ids.ts';
import { member } from './schema.ts';
import { seedMembers } from './seed-data.ts';

/**
 * Idempotent: running it twice leaves the same rows. Re-running after a deploy
 * is a normal thing to do, so it must not duplicate the team.
 */
async function seed() {
  const database = createDatabase(process.env.DATABASE_URL);
  await migrate(database);
  const { db } = database;

  for (const person of seedMembers) {
    // Matched on lowercased email because that is what the unique index uses.
    const [existing] = await db
      .select({ id: member.id })
      .from(member)
      .where(sql`lower(${member.email}) = lower(${person.email})`)
      .limit(1);

    const fields = {
      name: person.name,
      countryCode: person.countryCode,
      timezone: person.timezone,
      role: person.role,
      active: true,
    };

    if (existing) {
      await db.update(member).set(fields).where(eq(member.id, existing.id));
    } else {
      await db.insert(member).values({ id: ids.member(), email: person.email, ...fields });
    }
  }

  const rows = await db.select().from(member);
  const byCountry = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.countryCode] = (acc[r.countryCode] ?? 0) + 1;
    return acc;
  }, {});

  console.log(`seeded ${rows.length} members:`, byCountry);
  await database.close();
}

await seed();
