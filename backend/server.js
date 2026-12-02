const fs = require('fs');
const path = require('path');
const config = require('./config');
const { createApp, initializeApp } = require('./interfaces/http/app');

const app = createApp(config);

/* Passwords that ship in the docs and in .env.example. The app prints the admin
   password on first boot, so leaving one of these in place on a server would
   hand the admin panel to anyone reading the logs. */
const PLACEHOLDER_PASSWORDS = new Set(['admin123', 'change-me', 'changeme', 'password', 'admin', 'secret']);

/* Uploads and the JSON data file both live in folders that are not versioned,
   so a fresh checkout or container has to create them before anything writes. */
function ensureDirectories() {
  for (const dir of [config.uploadDir, path.dirname(config.dataFile)]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function checkProductionConfig() {
  if (!config.isProduction) return;

  if (PLACEHOLDER_PASSWORDS.has(String(config.defaultAdminPassword).toLowerCase())) {
    throw new Error(
      'ADMIN_DEFAULT_PASSWORD is still a placeholder. Set a strong one in the environment ' +
      'before running in production.'
    );
  }
  if (!config.databaseUrl) {
    console.warn(
      '[warn] No DATABASE_URL set, so content lives in a JSON file on this instance\'s local disk. ' +
      'It is lost whenever the instance is replaced. Set DATABASE_URL to a Postgres database ' +
      'and mount a volume for frontend/uploads.'
    );
  }
  if (/localhost|127\.0\.0\.1/.test(config.publicUrl)) {
    console.warn('[warn] PUBLIC_URL still points at localhost, so password-reset emails will link to the wrong host.');
  }
}

async function start() {
  ensureDirectories();
  checkProductionConfig();
  await initializeApp(app);

  const server = app.listen(config.port, config.host, () => {
    console.log('==========================================');
    console.log('  KKD Films Production  -  Website');
    console.log(`  Environment: ${config.env}`);
    console.log(`  Listening  : http://${config.host}:${config.port}`);
    console.log(`  Health     : /healthz`);
    console.log(`  Data store : ${config.databaseUrl ? 'PostgreSQL' : 'JSON file'}`);
    console.log('==========================================');
  });

  /* Hosts stop an instance with SIGTERM. Finish the in-flight requests and
     close the data store first, so a write is never cut in half. */
  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    console.log(`[shutdown] ${signal} received  -  closing down.`);
    server.close(async () => {
      try {
        if (app.locals.store && typeof app.locals.store.close === 'function') {
          await app.locals.store.close();
        }
      } catch (error) {
        console.error('[shutdown] Failed to close the data store:', error.message);
      }
      process.exit(0);
    });
    // If a request hangs, do not wait forever.
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) {
  start().catch((error) => {
    console.error('[startup] Failed to start:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, start };
