const crypto = require('crypto');
const { base32Encode, verifyTotpWithDrift, normalizeToken } = require('../../infrastructure/auth/totp');

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

// Local recovery path: when email cannot be sent, the one-time reset link is
// written to the server console instead. It is never returned to the client,
// so only someone with access to the server output can use it.
function logResetLink(link, reason) {
  console.warn(`
[password reset] ${reason}
[password reset] One-time link (valid 30 minutes, do not share):
[password reset] ${link}
`);
}

function passwordsMatch(actual, expected) {
  if (!actual || !expected || actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

class AuthService {
  constructor({ store, defaultPassword, adminEmail, mailer, publicUrl }) {
    this.store = store;
    this.defaultPassword = defaultPassword;
    this.adminEmail = adminEmail;
    this.mailer = mailer;
    this.publicUrl = publicUrl;
  }

  async ensureAdminPassword() {
    const db = await this.store.load();
    db.admin = db.admin || {};
    let changed = false;
    if (!db.admin.username) { db.admin.username = 'admin'; changed = true; }
    if (!db.admin.name) { db.admin.name = 'Administrator'; changed = true; }
    if (!db.admin.email) { db.admin.email = this.adminEmail; changed = true; }
    if (!db.admin.passwordHash) {
      db.admin.salt = crypto.randomBytes(16).toString('hex');
      db.admin.passwordHash = hashPassword(this.defaultPassword, db.admin.salt);
      console.log(`[setup] Admin created  -  username: "admin"  password: "${this.defaultPassword}"`);
      changed = true;
    }
    if (changed) await this.store.save(db);
  }

  async login(username, password, totpToken) {
    const db = await this.store.load();
    db.admin = db.admin || {};
    if (!db.admin.passwordHash) await this.ensureAdminPassword();
    const current = await this.store.load();
    const attempt = username && password ? hashPassword(password, current.admin.salt) : null;
    if (!attempt || !passwordsMatch(attempt, current.admin.passwordHash) || username !== current.admin.username) {
      return { error: 'Invalid username or password' };
    }
    // Password is valid. If MFA is on, the TOTP code (or a recovery code) is
    // also required before a session is created.
    const mfa = current.admin.mfa;
    if (mfa && mfa.enabled) {
      let recoveryUsed = false;
      const supplied = normalizeToken(totpToken).toLowerCase();
      const codeOk = verifyTotpWithDrift(mfa.secret, supplied)
        || (mfa.recoveryCodes || []).some((hash, index) => {
          const provided = crypto.createHash('sha256').update(supplied).digest('hex');
          if (provided.length !== hash.length
            || !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(hash))) return false;
          // Single-use: burn the recovery code on success.
          current.admin.mfa.recoveryCodes.splice(index, 1);
          recoveryUsed = true;
          return true;
        });
      if (!codeOk) {
        return { mfaRequired: true, error: 'Valid authenticator code required' };
      }
      if (recoveryUsed) await this.store.save(current);
    }
    return {
      username: current.admin.username,
      name: current.admin.name,
      defaultPassword: password === this.defaultPassword
    };
  }

  async changePassword(currentPassword, nextPassword) {
    const db = await this.store.load();
    if (!currentPassword || !nextPassword) {
      return { error: 'Current and new password required', status: 400 };
    }
    const attempt = hashPassword(currentPassword, db.admin.salt);
    if (!passwordsMatch(attempt, db.admin.passwordHash)) {
      return { error: 'Current password is incorrect', status: 401 };
    }
    if (String(nextPassword).length < 6) {
      return { error: 'New password must be at least 6 characters', status: 400 };
    }
    db.admin.salt = crypto.randomBytes(16).toString('hex');
    db.admin.passwordHash = hashPassword(nextPassword, db.admin.salt);
    await this.store.save(db);
    return { ok: true };
  }

  async getMfaStatus() {
    const db = await this.store.load();
    return { ok: true, enabled: Boolean(db.admin && db.admin.mfa && db.admin.mfa.enabled) };
  }

  // Generates (but does not enable) a pending TOTP secret and returns the
  // otpauth:// URI + QR data URL for Microsoft/Google Authenticator.
  async setupMfa() {
    const db = await this.store.load();
    db.admin = db.admin || {};
    const secret = base32Encode(crypto.randomBytes(20));
    db.admin.mfa = { ...(db.admin.mfa || {}), pendingSecret: secret };
    await this.store.save(db);
    const label = encodeURIComponent(`KKD Films:${db.admin.username || 'admin'}`);
    const issuer = encodeURIComponent('KKD Films');
    const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    const qr = await require('qrcode').toDataURL(uri, { margin: 1, width: 240 });
    return { ok: true, secret, uri, qr };
  }

  // Confirms a code from the pending secret, then switches MFA on.
  async enableMfa(token) {
    const db = await this.store.load();
    const mfa = db.admin && db.admin.mfa;
    const secret = mfa && mfa.pendingSecret;
    if (!secret) return { error: 'Start MFA setup first', status: 400 };
    if (!verifyTotpWithDrift(secret, token)) {
      return { error: 'Invalid code. Check your authenticator and try again.', status: 400 };
    }
    // Hand out recovery codes once, at enable time.
    const recoveryCodes = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex'));
    db.admin.mfa = {
      enabled: true,
      secret,
      recoveryCodes: recoveryCodes.map((code) =>
        crypto.createHash('sha256').update(code).digest('hex')
      )
    };
    await this.store.save(db);
    return { ok: true, recoveryCodes };
  }

  async disableMfa(token) {
    const db = await this.store.load();
    const mfa = db.admin && db.admin.mfa;
    if (!mfa || !mfa.enabled) return { error: 'MFA is not enabled', status: 400 };
    const supplied = normalizeToken(token).toLowerCase();
    const tokenOk = verifyTotpWithDrift(mfa.secret, supplied)
      || (mfa.recoveryCodes || []).some((hash) => {
        const provided = crypto.createHash('sha256').update(supplied).digest('hex');
        return provided.length === hash.length && crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(hash));
      });
    if (!tokenOk) return { error: 'Invalid code', status: 401 };
    delete db.admin.mfa;
    await this.store.save(db);
    return { ok: true };
  }

  async updateProfile(name, email) {
    const db = await this.store.load();
    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: 'A valid name and email are required', status: 400 };
    }
    db.admin = db.admin || {};
    db.admin.name = String(name).trim().slice(0, 120);
    db.admin.email = String(email).trim().toLowerCase().slice(0, 200);
    await this.store.save(db);
    return { ok: true, name: db.admin.name, email: db.admin.email };
  }

  async requestPasswordReset(email) {
    const db = await this.store.load();
    const adminEmail = String(db.admin && db.admin.email || this.adminEmail).toLowerCase();
    if (String(email || '').trim().toLowerCase() !== adminEmail) return { ok: true };
    const token = crypto.randomBytes(32).toString('hex');
    db.admin.resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    db.admin.resetTokenExpiresAt = Date.now() + 1000 * 60 * 30;
    const link = `${this.publicUrl.replace(/\/$/, '')}/reset-password?token=${token}`;

    if (!this.mailer) {
      await this.store.save(db);
      logResetLink(link, 'Email delivery is not configured (GMAIL_USER / GMAIL_APP_PASSWORD missing).');
      const failure = new Error('Email delivery is not configured, so the reset link was printed in the server console. It stays valid for 30 minutes.');
      failure.statusCode = 503;
      throw failure;
    }

    try {
      await this.mailer.sendMail({
        from: this.mailer.options.auth.user,
        to: adminEmail,
        subject: 'KKD Films admin password reset',
        text: `Reset your KKD Films admin password within 30 minutes: ${link}`,
        html: `<p>Reset your KKD Films admin password within 30 minutes:</p><p><a href="${link}">${link}</a></p>`
      });
    } catch (error) {
      // Keep the token alive so the console link below can still be used.
      await this.store.save(db);
      const authFailed = error && error.code === 'EAUTH';
      logResetLink(link, authFailed
        ? 'Gmail rejected the credentials. Use a 16-character Gmail App Password (with 2-Step Verification enabled), then restart the server.'
        : `Email delivery failed (${(error && error.code) || 'unknown error'}).`);
      const failure = new Error(authFailed
        ? 'Email delivery is not configured correctly. Use a Gmail App Password, then restart the server. A one-time reset link was printed in the server console.'
        : 'Unable to send the password reset email. A one-time reset link was printed in the server console.');
      failure.statusCode = 503;
      throw failure;
    }
    await this.store.save(db);
    return { ok: true };
  }

  async resetPassword(token, nextPassword) {
    const db = await this.store.load();
    // Constant-time comparison so response timing can't leak the token
    const provided = crypto.createHash('sha256').update(String(token || '')).digest('hex');
    const stored = String(db.admin && db.admin.resetTokenHash || '');
    const valid = stored.length > 0 && provided.length === stored.length
      && crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(stored));
    if (!db.admin || !valid || db.admin.resetTokenExpiresAt < Date.now()) {
      return { error: 'This reset link is invalid or expired', status: 400 };
    }
    if (!nextPassword || String(nextPassword).length < 6) {
      return { error: 'New password must be at least 6 characters', status: 400 };
    }
    db.admin.salt = crypto.randomBytes(16).toString('hex');
    db.admin.passwordHash = hashPassword(nextPassword, db.admin.salt);
    delete db.admin.resetTokenHash;
    delete db.admin.resetTokenExpiresAt;
    await this.store.save(db);
    return { ok: true };
  }
}

module.exports = { AuthService, hashPassword };
