const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

/* The shape a brand-new install starts from. The content service fills in the
   blogs and the auth service creates the first admin, so this only has to be
   a valid, empty document. */
function emptyDatabase() {
  return {
    site: {},
    portfolio: [],
    projects: [],
    blogs: [],
    messages: [],
    admin: {}
  };
}


class JsonStore {
  constructor(dataFile) {
    this.dataFile = dataFile;
  }

  // The data file is deliberately not versioned, so on a fresh checkout or a
  // new container there is nothing to read yet. Create it here rather than
  // crashing on the first load.
  async init() {
    fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
    if (!fs.existsSync(this.dataFile)) {
      fs.writeFileSync(this.dataFile, JSON.stringify(emptyDatabase(), null, 2), 'utf8');
      console.log(`[store] Created a new data file at ${this.dataFile}`);
    }
  }

  async load() {
    try {
      return JSON.parse(fs.readFileSync(this.dataFile, 'utf8'));
    } catch (error) {
      // A missing file is expected on a fresh install. A corrupt one is not,
      // so it is left to fail loudly instead of being silently replaced.
      if (error.code !== 'ENOENT') throw error;
      await this.init();
      return JSON.parse(fs.readFileSync(this.dataFile, 'utf8'));
    }
  }

  async save(data) {
    fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
    if (fs.existsSync(this.dataFile)) {
      fs.writeFileSync(this.dataFile + '.bak', fs.readFileSync(this.dataFile));
    }
    fs.writeFileSync(this.dataFile, JSON.stringify(data, null, 2), 'utf8');
  }

  async close() {}
}

/* The whole site is a few kilobytes of JSON, so one row holding the entire
   document is simpler and safer than mirroring it into many tables: every save
   is a single atomic upsert, and there is no partial state to reconcile. */
class PostgresStore {
  constructor(connectionString) {
    this.pool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
      ssl: sslOption(connectionString)
    });
    // An idle client error must not crash the process.
    this.pool.on('error', (error) => {
      console.error('[store] Postgres pool error:', error.message);
    });
  }

  async init() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS site_content (
        key text PRIMARY KEY,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  async load() {
    const { rows } = await this.pool.query('SELECT data FROM site_content WHERE key = $1', ['site']);
    return { ...emptyDatabase(), ...(rows[0] ? rows[0].data : {}) };
  }

  async save(data) {
    await this.pool.query(
      `INSERT INTO site_content (key, data, updated_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      ['site', JSON.stringify(data)]
    );
  }

  async close() {
    await this.pool.end();
  }
}

/* Hosted Postgres normally requires TLS. The connection string decides on its
   own when it carries sslmode; DATABASE_SSL=true forces TLS for providers whose
   certificate the host does not trust. Set DATABASE_SSL=false to turn it off. */
function sslOption(connectionString) {
  if (process.env.DATABASE_SSL === 'false') return false;
  if (process.env.DATABASE_SSL === 'true') return { rejectUnauthorized: false };
  return /sslmode=disable/.test(connectionString) ? false : undefined;
}

function createDataStore({ dataFile, databaseUrl }) {
  return databaseUrl
    ? new PostgresStore(databaseUrl)
    : new JsonStore(dataFile || path.join(__dirname, '..', '..', 'data', 'db.json'));
}

module.exports = { createDataStore };
