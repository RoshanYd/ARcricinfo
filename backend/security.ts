import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

// ─── Cryptographic Password Hashing (scrypt + random salt) ───────────────────
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SALT_BYTES = 16;

const COMMON_WEAK_PASSWORDS = new Set([
  '123456', '12345678', '123456789', '1234567890',
  'password', 'password1', 'password123', 'qwerty', 'qwerty123',
  'abc123', 'admin123', 'letmein', 'welcome', 'monkey', 'dragon',
  'cricket', 'cricket123', 'arcricinfo', 'mock_mobile_password_2025',
]);

export function validatePasswordPolicy(password: string): { valid: boolean; reason?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, reason: 'Password is required.' };
  }
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'Password must be 128 characters or fewer.' };
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, reason: 'Password must include uppercase, lowercase, a number, and a special character.' };
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    return { valid: false, reason: 'This password is too common. Please choose a stronger password.' };
  }
  return { valid: true };
}

/**
 * Hashes a plaintext password using memory-hard scrypt with a 16-byte CSPRNG salt.
 * Format: scrypt$N$r$p$saltHex$hashHex
 */
export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(SALT_BYTES);
    crypto.scrypt(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derivedKey.toString('hex')}`);
    });
  });
}

/**
 * Verifies a plaintext password against a stored scrypt hash using constant-time comparison.
 */
export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const parts = storedHash.split('$');
      if (parts.length !== 6 || parts[0] !== 'scrypt') return resolve(false);
      const n = Number(parts[1]);
      const r = Number(parts[2]);
      const p = Number(parts[3]);
      const saltHex = parts[4];
      const expectedHex = parts[5];
      if (!saltHex || !expectedHex) return resolve(false);
      const salt = Buffer.from(saltHex, 'hex');
      const expectedKey = Buffer.from(expectedHex, 'hex');
      if (!n || !r || !p || salt.length === 0 || expectedKey.length === 0) return resolve(false);

      crypto.scrypt(password, salt, expectedKey.length, { N: n, r, p }, (err, derivedKey) => {
        if (err) return resolve(false);
        if (derivedKey.length !== expectedKey.length) return resolve(false);
        resolve(crypto.timingSafeEqual(derivedKey, expectedKey));
      });
    } catch {
      resolve(false);
    }
  });
}

// ─── HTTP Security Headers Middleware ────────────────────────────────────────
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

// ─── Sliding-Window In-Memory Rate Limiter ───────────────────────────────────
export function createRateLimiter(options: { windowMs: number; maxRequests: number; message?: string }) {
  const hits = new Map<string, number[]>();

  // Periodic cleanup to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, timestamps] of hits.entries()) {
      const recent = timestamps.filter((t) => now - t < options.windowMs);
      if (recent.length === 0) hits.delete(ip);
      else hits.set(ip, recent);
    }
  }, Math.max(30_000, options.windowMs));
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() || req.ip || 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < options.windowMs);

    if (recent.length >= options.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.ceil((oldest + options.windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
      return res.status(429).json({
        error: options.message || 'Too many requests. Please slow down and try again shortly.',
      });
    }

    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

// ─── Origin Check Helper (Cross-Browser CORS) ────────────────────────────────
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // curl / same-origin / server-to-server

  const envOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (envOrigins.includes(origin)) return true;

  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host.endsWith('.vercel.app') || host.endsWith('.onrender.com') || host.endsWith('.netlify.app')) {
      return parsed.protocol === 'https:';
    }
  } catch {
    return false;
  }
  return false;
}
