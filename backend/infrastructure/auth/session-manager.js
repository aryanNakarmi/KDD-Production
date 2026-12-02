const crypto = require('crypto');

class SessionManager {
  constructor(ttlMs = 1000 * 60 * 60 * 8) {
    this.ttlMs = ttlMs;
    this.sessions = new Map();
  }

  create(username) {
    this.sweep();
    const token = crypto.randomBytes(32).toString('hex');
    this.sessions.set(token, { username, expires: Date.now() + this.ttlMs });
    return token;
  }

  sweep() {
    const now = Date.now();
    for (const [token, session] of this.sessions) {
      if (session.expires < now) this.sessions.delete(token);
    }
  }

  // Invalidate every session except the current one (used after a password change)
  destroyOthers(keepToken) {
    for (const token of [...this.sessions.keys()]) {
      if (token !== keepToken) this.sessions.delete(token);
    }
  }

  clearAll() {
    this.sessions.clear();
  }

  destroy(token) {
    this.sessions.delete(token);
  }

  getUser(token) {
    const session = token && this.sessions.get(token);
    if (!session) return null;
    if (session.expires < Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    return session.username;
  }
}

module.exports = { SessionManager };
