import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readText = (relPath: string) => fs.readFileSync(path.resolve(relPath), 'utf8');

describe('Usability, Regression, Hygiene & Infra Auditing', () => {
  it('TC-UI-001 & TC-REG-001: index.html defines all 5 themes & contrast-safe modal hover overrides', () => {
    const html = readText('index.html');
    for (const themeClass of ['theme-light', 'theme-red', 'theme-green', 'theme-black', 'theme-creamy']) {
      assert.ok(html.includes(themeClass), `Missing CSS theme block for ${themeClass}`);
    }
    assert.ok(html.includes('Universal Hover & Selection Contrast Overrides'), 'Missing hover contrast guard in index.html');
  });

  it('TC-REG-001 & TC-UI-002: LiveScorer.tsx and App.tsx modals avoid whitewash hover states', () => {
    const scorer = readText('components/LiveScorer.tsx');
    assert.ok(!scorer.includes('hover:bg-blue-50'), 'LiveScorer must not use hover:bg-blue-50 which washes out text in dark/red themes');
    assert.ok(scorer.includes('hover:bg-accent/15'), 'Fielder buttons must use theme accent hover background');

    const app = readText('App.tsx');
    assert.ok(app.includes('const maxWicketsForSquad = Math.max(1, squadSize - 1)'), 'App.tsx must enforce N-1 All-Out rule');
    assert.ok(app.includes('if (currentWickets >= maxWickets) return null;'), 'PlayerSelectModal must not render when team is All Out');
  });

  it('TC-REG-002 & TC-REG-003: MatchDashboard bowler card & MatchSetup captain/scroll clipping fixes remain intact', () => {
    const dashboard = readText('components/MatchDashboard.tsx');
    assert.ok(dashboard.includes('BOWLING'), 'Bowler row must retain high-contrast BOWLING badge');

    const setup = readText('components/MatchSetup.tsx');
    assert.ok(setup.includes('p-1.5'), 'Squad container must preserve p-1.5 focus-ring buffer');
  });

  it('TC-REG-005: AuthScreen Google badge alignment & profile schema integrity', () => {
    const auth = readText('components/AuthScreen.tsx');
    assert.ok(auth.includes('Continue with Google'));
    assert.ok(!auth.includes('MOCK_MOBILE_PASSWORD_2025'), 'Hardcoded mock mobile password must remain removed');

    const server = readText('backend/server.ts');
    assert.ok(!server.includes('mobile_no: profile.mobileNo'), 'Unmigrated mobile_no column write must remain removed');
  });

  it('TC-SEC-006: .gitignore and .dockerignore protect all sensitive env/secret files', () => {
    const gitignore = readText('.gitignore');
    for (const pattern of ['.env', '.env.local', 'backend/.env', 'k8s/secret-*.yaml', '*.pem', '*.key']) {
      assert.ok(gitignore.includes(pattern), `.gitignore missing critical exclusion: ${pattern}`);
    }

    const dockerignore = readText('.dockerignore');
    assert.ok(dockerignore.includes('.env') && dockerignore.includes('backend/.env'));
  });

  it('TC-INFRA-001 & TC-INFRA-002: Dockerfiles, nginx CSP, Vercel & Kubernetes manifests are valid and complete', () => {
    const backendDocker = readText('backend/Dockerfile');
    assert.ok(backendDocker.includes('security.ts'), 'backend/Dockerfile must copy security.ts');
    assert.ok(backendDocker.includes('HEALTHCHECK'), 'backend/Dockerfile must configure HEALTHCHECK');

    const nginx = readText('nginx.conf');
    assert.ok(nginx.includes('Content-Security-Policy') && nginx.includes('/healthz'));

    const requiredK8s = [
      '00-namespace.yaml',
      '01-configmap.yaml',
      '02-frontend-deployment.yaml',
      '03-frontend-service.yaml',
      '04-backend-deployment.yaml',
      '05-backend-service.yaml',
      '06-ingress.yaml',
      '07-hpa.yaml',
      '08-pdb.yaml',
      '09-network-policy.yaml',
    ];
    for (const manifest of requiredK8s) {
      assert.ok(fs.existsSync(path.resolve('k8s', manifest)), `Missing k8s/${manifest}`);
    }
    assert.ok(readText('k8s/09-network-policy.yaml').includes('default-deny-all'));
    assert.ok(readText('k8s/07-hpa.yaml').includes('HorizontalPodAutoscaler'));
  });
});
