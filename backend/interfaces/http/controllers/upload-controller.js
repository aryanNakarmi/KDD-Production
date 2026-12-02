const fs = require('fs');
const path = require('path');

function createUploadController(uploadDir) {
  return {
    upload: (req, res) => {
      if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
      res.json({ ok: true, url: `/uploads/${req.file.filename}` });
    },

    remove: (req, res) => {
      const file = (req.query.file || '').replace(/^\/uploads\//, '');
      if (!file || file.includes('..') || file.includes('/') || file.includes('\\')) {
        return res.status(400).json({ error: 'Invalid file name' });
      }
      const fullPath = path.join(uploadDir, file);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      res.json({ ok: true });
    }
  };
}

module.exports = { createUploadController };
