function readToken(req) {
  const header = req.headers.cookie || '';
  const match = header.match(/(?:^|;\s*)token=([^;]+)/);
  if (!match) return req.headers['x-auth-token'] || null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function createAuthMiddleware(sessionManager) {
  const attachToken = (req, res, next) => {
    req.cookiesToken = readToken(req);
    next();
  };

  const requireAuth = (req, res, next) => {
    const token = req.cookiesToken;
    const user = token ? sessionManager.getUser(token) : null;
    if (!user) return res.status(401).json({ error: 'Not authorized' });
    req.authUser = user;
    req.authToken = token;
    next();
  };

  const requirePageAuth = (req, res, next) => {
    const token = req.cookiesToken;
    if (!token || !sessionManager.getUser(token)) return res.redirect('/login');
    next();
  };

  return { attachToken, requireAuth, requirePageAuth };
}

module.exports = { createAuthMiddleware };
