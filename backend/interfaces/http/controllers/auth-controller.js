function cookieAttributes(req, maxAge) {
  // Only send the Secure flag when the request actually arrived over HTTPS,
  // so the site keeps working on plain-HTTP local development.
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return `Path=/; HttpOnly; ${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

function createAuthController({ authService, sessionManager }) {
  return {
    login: async (req, res) => {
      const { username, password, code } = req.body || {};
      const result = await authService.login(username, password, code);
      if (result && result.mfaRequired) {
        return res.status(401).json({ error: result.error, mfaRequired: true });
      }
      if (!result || result.error) {
        return res.status(401).json({ error: (result && result.error) || 'Invalid username or password' });
      }
      const token = sessionManager.create(result.username);
      res.setHeader(
        'Set-Cookie',
        `token=${encodeURIComponent(token)}; ${cookieAttributes(req, 'Max-Age=28800')}`
      );
      res.json({ ok: true, name: result.name, defaultPassword: result.defaultPassword });
    },

    mfaStatus: async (req, res) => {
      res.json(await authService.getMfaStatus());
    },

    mfaSetup: async (req, res) => {
      res.json(await authService.setupMfa());
    },

    mfaEnable: async (req, res) => {
      const result = await authService.enableMfa(req.body && req.body.code);
      if (result.error) return res.status(result.status).json({ error: result.error });
      res.json(result);
    },

    mfaDisable: async (req, res) => {
      const result = await authService.disableMfa(req.body && req.body.code);
      if (result.error) return res.status(result.status).json({ error: result.error });
      res.json(result);
    },

    logout: (req, res) => {
      if (req.cookiesToken) sessionManager.destroy(req.cookiesToken);
      res.setHeader('Set-Cookie', `token=; ${cookieAttributes(req, 'Max-Age=0')}`);
      res.json({ ok: true });
    },

    changePassword: async (req, res) => {
      const result = await authService.changePassword(req.body && req.body.current, req.body && req.body.next);
      if (result.error) return res.status(result.status).json({ error: result.error });
      // A new password means any other (possibly stolen) session must die
      sessionManager.destroyOthers(req.authToken);
      res.json(result);
    },

    updateProfile: async (req, res) => {
      const result = await authService.updateProfile(req.body && req.body.name, req.body && req.body.email);
      if (result.error) return res.status(result.status).json({ error: result.error });
      res.json(result);
    },

    forgotPassword: async (req, res) => {
      const result = await authService.requestPasswordReset(req.body && req.body.email);
      res.json(result);
    },

    resetPassword: async (req, res) => {
      const result = await authService.resetPassword(req.body && req.body.token, req.body && req.body.password);
      if (result.error) return res.status(result.status).json({ error: result.error });
      // Password was reset via email link: log out everywhere
      sessionManager.clearAll();
      res.json(result);
    }
  };
}

module.exports = { createAuthController };
