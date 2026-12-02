const path = require('path');
require('dotenv').config();

const rootDir = path.join(__dirname, '..', '..');

module.exports = {
  rootDir,
  env: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: process.env.PORT || 3000,
  // bind every interface by default so the app is reachable inside a container
  host: process.env.HOST || '0.0.0.0',
  dataFile: path.join(rootDir, 'backend', 'data', 'db.json'),
  uploadDir: path.join(rootDir, 'frontend', 'uploads'),
  frontendDir: path.join(rootDir, 'frontend'),
  // Postgres connection string. Empty means the JSON file store is used.
  databaseUrl: process.env.DATABASE_URL,
  defaultAdminPassword: process.env.ADMIN_DEFAULT_PASSWORD || 'admin123',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@example.com',
  mailUser: process.env.GMAIL_USER || process.env.ADMIN_EMAIL,
  mailPassword: process.env.GMAIL_APP_PASSWORD && process.env.GMAIL_APP_PASSWORD.replace(/\s/g, ''),
  publicUrl: process.env.PUBLIC_URL || 'http://localhost:3000'
};
