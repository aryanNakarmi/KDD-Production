const path = require('path');
require('dotenv').config();
const { createDataStore } = require('../infrastructure/repositories/data-store');

/* Copies the local JSON content file into the Postgres database named by
   DATABASE_URL. Running it twice is safe, but the database copy is replaced
   with whatever is in the file, so take an export first if it has newer edits. */
async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set before running the migration');
  }

  const source = createDataStore({
    dataFile: path.join(__dirname, '..', 'data', 'db.json')
  });
  const target = createDataStore({ databaseUrl: process.env.DATABASE_URL });

  await target.init();
  try {
    const data = await source.load();
    await target.save(data);
    console.log(
      `Imported data/db.json into Postgres (${data.blogs?.length || 0} posts, ` +
      `${data.portfolio?.length || 0} portfolio items).`
    );
  } finally {
    await target.close();
  }
}

migrate().catch((error) => {
  console.error('[migration] Failed:', error.message);
  process.exitCode = 1;
});
