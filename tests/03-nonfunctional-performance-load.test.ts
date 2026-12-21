import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';

const PERF_PORT = 4097;
const BASE_URL = `http://127.0.0.1:${PERF_PORT}`;

describe('Non-Functional Testing — Performance, Load & Stress Rate Limiting', () => {
  let serverProc: ChildProcess;

  before(async () => {
    const tsxCli = path.resolve('backend/node_modules/tsx/dist/cli.mjs');
    serverProc = spawn(process.execPath, [tsxCli, 'server.ts'], {
      cwd: path.resolve('backend'),
      env: { ...process.env, PORT: String(PERF_PORT), NODE_ENV: 'test' },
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
    assert.ok(healthy, `Perf test backend failed to start on ${BASE_URL}`);
  });

  after(() => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
  });

  it('TC-PERF-001: meets < 200ms p95 response latency SLA over 30 sequential requests', async () => {
    const latencies: number[] = [];
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      const res = await fetch(`${BASE_URL}/health`);
      const elapsed = performance.now() - start;
      assert.equal(res.status, 200);
      latencies.push(elapsed);
    }

    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    console.log(`   [Perf] /health p50=${p50.toFixed(2)}ms, p95=${p95.toFixed(2)}ms`);
    assert.ok(p95 < 200, `Expected p95 < 200ms, got ${p95.toFixed(2)}ms`);
  });

  it('TC-PERF-002: sustains 50 concurrent burst connections with 0 errors', async () => {
    const start = performance.now();
    const responses = await Promise.all(
      Array.from({ length: 50 }, () => fetch(`${BASE_URL}/health`).then((r) => r.status))
    );
    const totalMs = performance.now() - start;
    console.log(`   [Load] 50 concurrent /health requests completed in ${totalMs.toFixed(2)}ms`);
    assert.equal(responses.filter((s) => s === 200).length, 50);
    assert.ok(totalMs < 2000, `Burst load took too long: ${totalMs.toFixed(2)}ms`);
  });

  it('TC-PERF-003: enforces auth brute-force rate limit (HTTP 429 + Retry-After after 30 requests)', async () => {
    const statuses: number[] = [];
    let retryAfter: string | null = null;

    for (let i = 0; i < 35; i++) {
      const res = await fetch(`${BASE_URL}/api/auth/validate-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'Cricket@2026!' }),
      });
      statuses.push(res.status);
      if (res.status === 429 && !retryAfter) {
        retryAfter = res.headers.get('retry-after');
      }
    }

    const okCount = statuses.filter((s) => s === 200).length;
    const throttledCount = statuses.filter((s) => s === 429).length;
    console.log(`   [Stress] Rate limiter: ${okCount} allowed, ${throttledCount} throttled (429), Retry-After=${retryAfter}s`);
    assert.equal(okCount, 30, 'First 30 requests within window should pass');
    assert.equal(throttledCount, 5, 'Requests 31-35 should return HTTP 429');
    assert.ok(Number(retryAfter) > 0, '429 response must include positive Retry-After header');
  });
});
