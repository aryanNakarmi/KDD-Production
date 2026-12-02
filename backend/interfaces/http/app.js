const express = require('express');
const path = require('path');
const { createDataStore } = require('../../infrastructure/repositories/data-store');
const { SessionManager } = require('../../infrastructure/auth/session-manager');
const { AuthService } = require('../../application/services/auth-service');
const { ContentService } = require('../../application/services/content-service');
const { createAuthMiddleware } = require('./middleware/auth');
const { securityHeaders } = require('./middleware/security');
const { createAuthController } = require('./controllers/auth-controller');
const { createContentController } = require('./controllers/content-controller');
const { createUploadController } = require('./controllers/upload-controller');
const { createApiRouter } = require('./routes');
const nodemailer = require('nodemailer');

function createApp(config) {
  const store = createDataStore({
    dataFile: config.dataFile,
    databaseUrl: config.databaseUrl
  });
  const sessionManager = new SessionManager();
  const mailer = config.mailUser && config.mailPassword
    ? nodemailer.createTransport({ service: 'gmail', auth: { user: config.mailUser, pass: config.mailPassword } })
    : null;
  if (!mailer) {
    console.warn('[mail] GMAIL_USER / GMAIL_APP_PASSWORD not set  -  password-reset emails are disabled.');
  }
  const contentService = new ContentService(store);
  const authService = new AuthService({
    store,
    defaultPassword: config.defaultAdminPassword,
    adminEmail: config.adminEmail,
    mailer,
    publicUrl: config.publicUrl
  });
  const authMiddleware = createAuthMiddleware(sessionManager);
  const authController = createAuthController({ authService, sessionManager });
  const contentController = createContentController(contentService);
  const uploadController = createUploadController(config.uploadDir);

  const app = express();
  app.set('trust proxy', 1); // so req.ip and req.secure work behind a reverse proxy
  app.disable('x-powered-by');

  /* ---------- liveness probe ---------- */
  // Hosts poll this to decide whether the instance is healthy. It must stay
  // unauthenticated and must not touch the data store.
  app.get('/healthz', (req, res) => {
    res.json({ ok: true, uptime: Math.round(process.uptime()) });
  });
  app.locals.store = store;
  app.locals.services = { authService, contentService };
  app.use(securityHeaders(config));
  app.use(express.json({ limit: '2mb' }));
  app.use(authMiddleware.attachToken);

  /* ---------- static assets ---------- */
  app.get('/admin.html', authMiddleware.requirePageAuth, (req, res) => {
    res.sendFile(path.join(config.frontendDir, 'pages', 'admin.html'));
  });
  app.use('/css', express.static(path.join(config.frontendDir, 'assets', 'css')));
  app.use('/js', express.static(path.join(config.frontendDir, 'assets', 'js')));
  app.use('/images', express.static(path.join(config.frontendDir, 'assets', 'images'), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('logo.svg')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
  }));
  app.use('/uploads', express.static(config.uploadDir));

  /* ---------- API ---------- */
  app.use('/api', createApiRouter({
    config,
    authMiddleware,
    authController,
    contentController,
    uploadController
  }));

  /* ---------- pages ---------- */
  const page = (name) => path.join(config.frontendDir, 'pages', name);
  app.get(['/', '/index.html'], (req, res) => res.sendFile(page('index.html')));
  for (const name of ['about', 'services', 'portfolio', 'contact', 'blog']) {
    app.get(`/${name}`, (req, res) => res.sendFile(page(`${name}.html`)));
    app.get(`/${name}/`, (req, res) => res.sendFile(page(`${name}.html`)));
  }
  for (const [route, file] of [
    ['/services/:slug', 'service.html'],
    ['/services/:slug/', 'service.html'],
    ['/service/:slug', 'service.html'],
    ['/service/:slug/', 'service.html'],
    ['/blog/:slug', 'blog-post.html'],
    ['/blog/:slug/', 'blog-post.html']
  ]) {
    app.get(route, (req, res) => res.sendFile(page(file)));
  }
  // The old sister-brand pages were removed; keep their URLs from falling
  // through to the blog-post catch-all below.
  app.use(['/cnc', '/merx', '/sisters'], (req, res) => res.status(404).send('Page not found'));

  app.get('/login', (req, res) => res.sendFile(page('login.html')));
  app.get('/reset-password', (req, res) => res.sendFile(page('reset-password.html')));
  app.get('/reset-password/', (req, res) => res.sendFile(page('reset-password.html')));
  app.get('/forgot-password', (req, res) => res.sendFile(page('forgot-password.html')));
  app.get('/forgot-password/', (req, res) => res.sendFile(page('forgot-password.html')));
  app.get('/admin', authMiddleware.requirePageAuth, (req, res) => res.sendFile(page('admin.html')));

  // Direct slug support (e.g. /what-a-film-crew-actually-does-on-shoot-day/)
  app.get(['/:slug', '/:slug/'], (req, res, next) => {
    if (req.params.slug.includes('.')) return next();
    res.sendFile(page('blog-post.html'));
  });

  app.use((error, req, res, next) => {
    const msg = error.message || String(error);
    const stack = error.stack ? error.stack.split('\n').slice(0, 3).join('\n') : '';
    console.error(`[server] ${msg}${stack ? ' | ' + stack : ''}`);
    if (res.headersSent) return next(error);
    // Multer reports upload failures with its own codes rather than a status.
    // A file over the limit is a 413, anything else the client sent wrong is a 400.
    const isMulter = error.name === 'MulterError';
    const status = (isMulter && error.code === 'LIMIT_FILE_SIZE') ? 413
      : isMulter ? 400
      : error.statusCode || (error.type === 'entity.too.large' ? 413 : 500);
    res.status(status).json({
      error: status === 500 ? 'Internal server error'
        : (isMulter && error.code === 'LIMIT_FILE_SIZE') ? 'That file is too large. The limit is 64 MB.'
        : msg
    });
  });

  return app;
}

async function initializeApp(app) {
  await app.locals.store.init();
  await app.locals.services.authService.ensureAdminPassword();
  return app;
}

module.exports = { createApp, initializeApp };
