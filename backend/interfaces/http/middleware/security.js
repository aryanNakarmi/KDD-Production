const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Basic security headers applied to every response.
 * CSP allows Google Fonts, inline scripts/styles (used by the public pages),
 * https/data/blob images (admins can paste external image URLs), and the
 * video players used by gallery entries: YouTube, Vimeo, and SharePoint /
 * OneDrive embeds (Microsoft Stream on SharePoint). SharePoint links only
 * render for viewers who are signed in to Microsoft 365 with access to the
 * file; public visitors should use YouTube, Vimeo or a direct video file.
 */
function securityHeaders(config = {}) {
  const isHttps = /^https:/i.test(config.publicUrl || '');
  const csp = [
    "default-src 'self'",
    "img-src 'self' data: blob: https:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "script-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://*.sharepoint.com https://*.office.com https://*.office.net https://*.onedrive.live.com https://login.microsoftonline.com",
    "media-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ');

  return (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Content-Security-Policy', csp);
    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  };
}

/**
 * Simple in-memory rate limiter (per IP). Good enough for a single-process
 * site; swap for a store-backed limiter if this is ever clustered.
 */
function createRateLimiter({ windowMs = DEFAULT_WINDOW_MS, max = 10, message = 'Too many requests. Please try again later.' } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (hits.size > 10000) {
      for (const [key2, entry2] of hits) {
        if (entry2.resetAt <= now) hits.delete(key2);
      }
    }
    if (entry.count > max) {
      return res.status(429).json({ error: message });
    }
    next();
  };
}

module.exports = { securityHeaders, createRateLimiter };
