import { createDb } from './client.ts';
import { DEFAULT_STORE_SLUG, seedDevelopmentData } from './seed.ts';

async function main(): Promise<void> {
  const url =
    process.env['DATABASE_URL'] ?? 'postgres://app_user:app_password@127.0.0.1:5432/bookstore';
  const handle = createDb(url, 2);
  try {
    const { booksInserted } = await seedDevelopmentData(handle.db);
    process.stdout.write(
      `Seeded store "${DEFAULT_STORE_SLUG}" (${String(booksInserted)} new sample book(s)).\n`,
    );
  } finally {
    await handle.close();
  }
}

try {
  await main();
} catch (error: unknown) {
  process.stderr.write(`Seed failed: ${String(error)}\n`);
  process.exitCode = 1;
}
