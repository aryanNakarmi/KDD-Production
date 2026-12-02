const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function hotp(secretBuffer, counter) {
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', secretBuffer).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(code % 1e6).padStart(6, '0');
}

// Authenticator apps show the code as "123 456" and users often paste it with
// spaces or dashes, so accept those too.
function normalizeToken(token) {
  return String(token || '').replace(/[\s-]/g, '');
}

// Verify a 6-digit code against the current time step, allowing +/- 1 step
// (30s) of clock drift between the server and the phone.
function verifyTotp(secretBase32, token, step = 0) {
  const secret = base32Decode(secretBase32);
  const code = normalizeToken(token);
  if (!secret.length || !/^\d{6}$/.test(code)) return false;
  const counter = Math.floor(Date.now() / 1000 / 30) + step;
  return hotp(secret, counter) === code;
}

function verifyTotpWithDrift(secretBase32, token, window = 1) {
  for (let drift = -window; drift <= window; drift++) {
    if (verifyTotp(secretBase32, token, drift)) return true;
  }
  return false;
}

module.exports = { base32Encode, base32Decode, verifyTotp, verifyTotpWithDrift, normalizeToken };
