import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import { io as ioClient } from 'socket.io-client';
import { createClient } from '@supabase/supabase-js';
import {
  evaluatePasswordStrength,
  normalizeEmail,
  sanitizeDisplayText,
} from '../utils/authSecurity';
import {
  hashPassword,
  verifyPassword,
  validatePasswordPolicy,
  isAllowedOrigin,
} from '../backend/security';

const TEST_PORT = 4098;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

describe('Security, Auth & Integration Testing (MOD-AUTH & MOD-RT)', () => {
  let serverProc: ChildProcess;

  before(async () => {
    const tsxCli = path.resolve('backend/node_modules/tsx/dist/cli.mjs');
    serverProc = spawn(process.execPath, [tsxCli, 'server.ts'], {
      cwd: path.resolve('backend'),
      env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: 'test' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let healthy = false;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`${BASE_URL}/health`);
        if (res.ok) {
          healthy = true;
          break;
        }
      } catch {
        await delay(250);
      }
    }
    assert.ok(healthy, `Test backend failed to start on ${BASE_URL}`);
  });

  after(() => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
  });

  it('TC-SEC-002: hashes passwords using unique CSPRNG salts + scrypt and verifies in constant time', async () => {
    const hashA = await hashPassword('Cricket@2026!');
    const hashB = await hashPassword('Cricket@2026!');
    assert.ok(hashA.startsWith('scrypt$16384$8$1$'));
    assert.notEqual(hashA, hashB, 'Same password must yield distinct salted hashes');
    assert.equal(await verifyPassword('Cricket@2026!', hashA), true);
    assert.equal(await verifyPassword('WrongPass@2026!', hashA), false);
    assert.equal(await verifyPassword('Cricket@2026!', 'invalid-hash-format'), false);
  });

  it('TC-SEC-001: enforces strong password policy (BVA + EP) on both client & server', async () => {
    assert.equal(evaluatePasswordStrength('123456').isValid, false);
    assert.equal(evaluatePasswordStrength('abcdef1!').isValid, false); // missing uppercase
    assert.equal(evaluatePasswordStrength('Abcdef1!').isValid, true);  // 8 chars boundary
    assert.equal(validatePasswordPolicy('Abc1!').valid, false);        // 7 chars? 5 chars fail
    assert.equal(validatePasswordPolicy('Abcdef1').valid, false);      // missing special char
    assert.equal(validatePasswordPolicy('MOCK_MOBILE_PASSWORD_2025').valid, false);
    assert.equal(validatePasswordPolicy('Cricket@2026!').valid, true);

    const weakRes = await fetch(`${BASE_URL}/api/auth/validate-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'password123' }),
    });
    assert.equal(weakRes.status, 400);

    const okRes = await fetch(`${BASE_URL}/api/auth/validate-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'Cricket@2026!' }),
    });
    assert.equal(okRes.status, 200);
  });

  it('TC-UI-004: sanitizes display text and normalizes emails cleanly', () => {
    assert.equal(normalizeEmail('  Roshan.Yadav@Example.COM  '), 'roshan.yadav@example.com');
    assert.equal(sanitizeDisplayText('<script>Roshan</script>'), 'scriptRoshan/script');
  });

  it('TC-SEC-003 & TC-INT-001: blocks missing/forged JWT tokens on all protected endpoints (401)', async () => {
    const routes: Array<[string, RequestInit?]> = [
      ['/api/auth/session'],
      ['/api/profile'],
      ['/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: 'attacker', profile: { name: 'Eve' } }) }],
      ['/api/matches?userId=victim-id'],
      ['/api/teams?userId=victim-id'],
      ['/api/tournaments?userId=victim-id'],
      ['/api/notifications?userId=victim-id'],
    ];

    for (const [route, opts] of routes) {
      const noTokenRes = await fetch(`${BASE_URL}${route}`, opts);
      assert.equal(noTokenRes.status, 401, `Expected 401 without token on ${route}`);

      const badTokenHeaders = new Headers(opts?.headers);
      badTokenHeaders.set('Authorization', 'Bearer forged.invalid.jwt');
      const badTokenRes = await fetch(`${BASE_URL}${route}`, { ...opts, headers: badTokenHeaders });
      assert.equal(badTokenRes.status, 401, `Expected 401 for forged token on ${route}`);
    }
  });

  it('TC-SEC-004: Socket.IO prevents unauthenticated score broadcasts while allowing read-only spectators', async () => {
    const client = ioClient(BASE_URL, { autoConnect: true, transports: ['websocket'] });
    try {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 4000);
        client.on('connect', () => {
          clearTimeout(timer);
          resolve();
        });
      });

      const authErrorPromise = new Promise<{ message: string }>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Expected auth_error event')), 4000);
        client.on('auth_error', (payload) => {
          clearTimeout(timer);
          resolve(payload);
        });
      });

      client.emit('push_score_update', { matchId: 'spoof-match', matchData: {}, userId: 'spoof-user' });
      const errPayload = await authErrorPromise;
      assert.match(errPayload.message, /authentication required/i);
    } finally {
      client.disconnect();
    }
  });

  it('TC-SEC-005: sets HTTP security headers & enforces CORS allowlist', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('x-powered-by'), null);

    assert.equal(isAllowedOrigin('http://localhost:3001'), true);
    assert.equal(isAllowedOrigin('https://arcricinfo.vercel.app'), true);
    assert.equal(isAllowedOrigin('https://arcricinfo-backend.onrender.com'), true);
    assert.equal(isAllowedOrigin('https://evil-phishing.example.com'), false);
    assert.equal(isAllowedOrigin('http://insecure-site.vercel.app'), false);
  });

  it('TC-COMPAT-001 & TC-AUTH-001: cross-browser memory storage fallback & PKCE S256 OAuth URL generation work offline', async () => {
    const mem = new Map<string, string>();
    const client = createClient('https://sjabhigvaouchaljfqfq.supabase.co', 'dummy-anon-key', {
      auth: {
        flowType: 'pkce',
        autoRefreshToken: false,
        persistSession: true,
        detectSessionInUrl: false,
        storage: {
          getItem: (k) => mem.get(k) ?? null,
          setItem: (k, v) => { mem.set(k, v); },
          removeItem: (k) => { mem.delete(k); },
        },
      },
    });

    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: 'https://arcricinfo.vercel.app', skipBrowserRedirect: true },
    });

    assert.equal(error, null);
    assert.ok(data?.url);
    const parsed = new URL(data.url);
    assert.equal(parsed.searchParams.get('provider'), 'google');
    assert.equal(parsed.searchParams.get('code_challenge_method')?.toLowerCase(), 's256');
    assert.ok(mem.size > 0, 'PKCE code verifier must persist in memory adapter when browser storage is blocked');
  });
});
