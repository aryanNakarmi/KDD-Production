const crypto = require('crypto');
const fs = require('fs');
const multer = require('multer');
const path = require('path');

// Allow-list of real image types. SVG is intentionally excluded: served
// from the same origin it could execute scripts (stored XSS).
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
// Video containers every current browser plays natively. .mov is left out on
// purpose: outside Safari it does not play.
const VIDEO_EXTENSIONS = new Set(['.mp4', '.m4v', '.webm', '.ogv', '.ogg']);

// Multer applies a single ceiling to every upload on the instance, so it has
// to fit a short hero clip rather than only a photo. The type allow-list is
// what keeps this safe; uploads are admin-only and never executed.
const MAX_UPLOAD_BYTES = 64 * 1024 * 1024;

function createUploadMiddleware(uploadDir) {
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const ext = (path.extname(file.originalname) || '.jpg').toLowerCase();
      const prefix = VIDEO_EXTENSIONS.has(ext) ? 'vid' : 'img';
      cb(null, `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    }
  });

  return multer({
    storage,
    limits: { fileSize: MAX_UPLOAD_BYTES },
    fileFilter: (req, file, cb) => {
      const ext = (path.extname(file.originalname) || '').toLowerCase();
      const isImage = /^image\//.test(file.mimetype) && IMAGE_EXTENSIONS.has(ext);
      const isVideo = /^video\//.test(file.mimetype) && VIDEO_EXTENSIONS.has(ext);
      if (!isImage && !isVideo) {
        const error = new Error('Only JPG, PNG, GIF or WebP images, or MP4, WebM or Ogg video, are allowed');
        error.statusCode = 400;
        cb(error);
        return;
      }
      cb(null, true);
    }
  });
}

module.exports = { createUploadMiddleware };
