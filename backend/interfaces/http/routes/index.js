const express = require('express');
const { asyncHandler } = require('../middleware/async-handler');
const { createUploadMiddleware } = require('../middleware/upload');
const { createRateLimiter } = require('../middleware/security');

function createApiRouter({
  config,
  authMiddleware,
  authController,
  contentController,
  uploadController
}) {
  const router = express.Router();
  const { requireAuth } = authMiddleware;
  const upload = createUploadMiddleware(config.uploadDir);

  // Brute-force & spam protection for the unauthenticated endpoints
  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000, max: 10,
    message: 'Too many login attempts. Please try again in 15 minutes.'
  });
  const passwordResetLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000, max: 5,
    message: 'Too many password reset attempts. Please try again later.'
  });
  const contactLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000, max: 10,
    message: 'Too many messages sent. Please try again later.'
  });

  router.get('/site', asyncHandler(contentController.getSite));

  router.post('/contact', contactLimiter, asyncHandler(contentController.contact));
  router.post('/login', loginLimiter, asyncHandler(authController.login));
  router.post('/logout', authController.logout);

  router.get('/admin', requireAuth, asyncHandler(contentController.getAdmin));
  router.put('/site', requireAuth, asyncHandler(contentController.updateSite));

  router.post('/upload', requireAuth, upload.single('image'), uploadController.upload);
  router.delete('/upload', requireAuth, uploadController.remove);

  for (const collection of ['portfolio', 'projects']) {
    const controller = contentController[collection];
    router.get(`/${collection}`, requireAuth, asyncHandler(controller.list));
    router.post(`/${collection}`, requireAuth, asyncHandler(controller.create));
    router.put(`/${collection}/:id`, requireAuth, asyncHandler(controller.update));
    router.delete(`/${collection}/:id`, requireAuth, asyncHandler(controller.remove));
  }

  // Blog endpoints (read is public, write is protected)
  router.get('/blogs', asyncHandler(contentController.blogs.list));
  router.get('/blogs/:slugOrId', asyncHandler(contentController.getBlog));
  router.post('/blogs', requireAuth, asyncHandler(contentController.blogs.create));
  router.put('/blogs/:id', requireAuth, asyncHandler(contentController.blogs.update));
  router.delete('/blogs/:id', requireAuth, asyncHandler(contentController.blogs.remove));

  router.get('/messages', requireAuth, asyncHandler(contentController.messages.list));
  router.post('/messages', requireAuth, asyncHandler(contentController.messages.create));
  router.put('/messages/:id', requireAuth, asyncHandler(contentController.messages.update));
  router.delete('/messages/:id', requireAuth, asyncHandler(contentController.messages.remove));

  router.post('/slides', requireAuth, asyncHandler(contentController.createSlide));
  router.put('/slides/:id', requireAuth, asyncHandler(contentController.updateSlide));
  router.delete('/slides/:id', requireAuth, asyncHandler(contentController.removeSlide));

  router.post('/gallery', requireAuth, asyncHandler(contentController.createGallery));
  router.put('/gallery/:id', requireAuth, asyncHandler(contentController.updateGallery));
  router.delete('/gallery/:id', requireAuth, asyncHandler(contentController.removeGallery));

  router.post('/services', requireAuth, asyncHandler(contentController.createService));
  router.put('/services/:idx', requireAuth, asyncHandler(contentController.updateService));
  router.delete('/services/:idx', requireAuth, asyncHandler(contentController.removeService));

  router.get('/services/:serviceId/gallery', requireAuth, asyncHandler(contentController.listServiceGallery));
  router.post('/services/:serviceId/gallery', requireAuth, asyncHandler(contentController.addServiceGalleryImage));
  router.put('/services/:serviceId/gallery/:imageId', requireAuth, asyncHandler(contentController.updateServiceGalleryImage));
  router.delete('/services/:serviceId/gallery/:imageId', requireAuth, asyncHandler(contentController.removeServiceGalleryImage));

  router.post('/password', requireAuth, asyncHandler(authController.changePassword));
  router.get('/mfa', requireAuth, asyncHandler(authController.mfaStatus));
  router.post('/mfa/setup', requireAuth, asyncHandler(authController.mfaSetup));
  router.post('/mfa/enable', requireAuth, asyncHandler(authController.mfaEnable));
  router.post('/mfa/disable', requireAuth, asyncHandler(authController.mfaDisable));
  router.put('/profile', requireAuth, asyncHandler(authController.updateProfile));
  router.post('/forgot-password', passwordResetLimiter, asyncHandler(authController.forgotPassword));
  router.post('/reset-password', passwordResetLimiter, asyncHandler(authController.resetPassword));

  return router;
}

module.exports = { createApiRouter };
