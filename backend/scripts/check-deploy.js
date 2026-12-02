const fs = require('fs');
const path = require('path');
require('dotenv').config({ quiet: true });
const config = require('../config');
const { createDataStore } = require('../infrastructure/repositories/data-store');

/* Run this against the environment that is about to serve the site, before
   pointing DNS at it: it checks the things that only break once real content
   and a real host are involved. The app itself refuses to boot on the worst
   mistake (a placeholder admin password), but it cannot know whether the
   images the database points at actually travelled to this machine. */

const PLACEHOLDER_PASSWORDS = new Set(['admin123', 'change-me', 'changeme', 'password', 'admin', 'secret']);
const LOCAL_HOSTS = /localhost|127\.0\.0\.1/;

const results = [];
const ok = (name, detail) => results.push({ level: 'ok', name, detail });
const warn = (name, detail) => results.push({ level: 'warn', name, detail });
const fail = (name, detail) => results.push({ level: 'fail', name, detail });

function checkEnvironment() {
  if (config.isProduction) ok('NODE_ENV', 'production');
  else warn('NODE_ENV', `"${config.env}"  -  a hosted deployment should run NODE_ENV=production`);

  if (PLACEHOLDER_PASSWORDS.has(String(config.defaultAdminPassword).toLowerCase())) {
    fail('ADMIN_DEFAULT_PASSWORD', 'still a placeholder  -  the app refuses to boot in production with this value');
  } else {
    ok('ADMIN_DEFAULT_PASSWORD', 'not a placeholder');
  }

  if (/^https:\/\//i.test(config.publicUrl) && !LOCAL_HOSTS.test(config.publicUrl)) {
    ok('PUBLIC_URL', config.publicUrl);
  } else {
    fail('PUBLIC_URL', `${config.publicUrl}  -  reset emails would link here and HSTS is only sent for an https URL`);
  }

  if (config.mailUser && config.mailPassword) {
    ok('mail', `password-reset email sends as ${config.mailUser}`);
  } else {
    warn('mail', 'GMAIL_USER / GMAIL_APP_PASSWORD missing  -  password reset returns 503 and prints a console link');
  }
}

function checkUploadsDirectory() {
  try {
    fs.mkdirSync(config.uploadDir, { recursive: true });
    const probe = path.join(config.uploadDir, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    ok('uploads directory', `${config.uploadDir} is writable`);
  } catch (error) {
    fail('uploads directory', `${config.uploadDir} is not writable (${error.code || error.message})  -  uploads need a persistent volume`);
  }
}

/* Every image a visitor is shown comes from the database, so this is the check
   that catches a deploy where the container started but the volume is empty. */
function checkReferencedAssets(content) {
  const seen = new Set();
  const walk = (value) => {
    if (typeof value === 'string') {
      for (const match of value.matchAll(/\/(?:uploads|images)\/[A-Za-z0-9._-]+/g)) seen.add(match[0]);
      return;
    }
    if (Array.isArray(value)) return value.forEach(walk);
    if (value && typeof value === 'object') return Object.values(value).forEach(walk);
  };
  walk(content);

  const missing = [...seen].filter((ref) => {
    const disk = ref.startsWith('/uploads/')
      ? path.join(config.uploadDir, ref.slice('/uploads/'.length))
      : path.join(config.frontendDir, ref.slice(1).replace(/^images\//, 'assets/images/'));
    return !fs.existsSync(disk);
  });

  if (!seen.size) warn('content images', 'the content references no local images');
  else if (!missing.length) ok('content images', `all ${seen.size} referenced files are on disk`);
  else fail('content images', `${missing.length} of ${seen.size} referenced files are missing, e.g. ${missing.slice(0, 3).join(', ')}  -  copy the uploads onto the volume`);
}

async function run() {
  console.log(`\nDeploy check  -  ${config.databaseUrl ? 'PostgreSQL' : 'JSON file store'}\n`);

  checkEnvironment();
  checkUploadsDirectory();

  if (!config.databaseUrl) {
    warn('DATABASE_URL', 'unset  -  content lives in a JSON file on this instance and is lost when it is replaced');
    try {
      const store = createDataStore({ dataFile: config.dataFile });
      await store.init();
      checkReferencedAssets(await store.load());
    } catch (error) {
      fail('data store', error.message);
    }
  } else {
    const store = createDataStore({ databaseUrl: config.databaseUrl });
    try {
      await store.init();
      const content = await store.load();
      ok('DATABASE_URL', 'connected, schema present');
      checkReferencedAssets(content);
    } catch (error) {
      fail('DATABASE_URL', `cannot read the database (${error.message})`);
    } finally {
      await store.close().catch(() => {});
    }
  }

  const width = Math.max(...results.map((r) => r.name.length));
  for (const { level, name, detail } of results) {
    console.log(`  [${level === 'ok' ? 'ok  ' : level === 'warn' ? 'warn' : 'FAIL'}] ${name.padEnd(width)}  ${detail}`);
  }

  const failures = results.filter((r) => r.level === 'fail').length;
  const warnings = results.filter((r) => r.level === 'warn').length;
  console.log('');
  if (failures) {
    console.log(`Not ready: ${failures} failure(s), ${warnings} warning(s).`);
    process.exitCode = 1;
  } else {
    console.log(`Ready: ${results.length - warnings} checks passed, ${warnings} warning(s).`);
  }
}

run().catch((error) => {
  console.error('\n[deploy-check] Crashed:', error.message);
  process.exitCode = 1;
});
