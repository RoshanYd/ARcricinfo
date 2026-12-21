# IEEE 829 Master Test Plan — ARcricinfo Platform

| Document ID | `TP-ARCRIC-2026-v1.0` |
| :--- | :--- |
| **Project / Product** | **ARcricinfo** — Real-Time Cricket Scoring, Tournament & Analytics Platform |
| **Prepared By** | Roshan Yadav (Associate Quality Assurance Engineer) |
| **Version** | `1.0` (Release Candidate — Production & Scaled Cloud Readiness) |
| **Environment Stack** | React 19 + TypeScript + Vite PWA · Node.js + Express + Socket.IO · Supabase (PostgreSQL + Auth PKCE) · Docker + Kubernetes |
| **Production Targets** | Frontend: Vercel Global CDN · Backend: Render / Kubernetes Cluster (`arcricinfo` namespace) |

---

## 1. Introduction & Objectives
This Master Test Plan defines the end-to-end Quality Assurance strategy, scope, testing methodologies, resource allocation, entry/exit criteria, and scalability verification plan for **ARcricinfo**.  

**Primary QA Objectives:**
1. Validate 100% functional correctness of the Cricket Scoring Engine (including dynamic $N$-player squad All-Out rules, extras, Super Overs, retroactive ball editing, and tournament brackets).
2. Verify secure cross-browser Authentication & Authorization (Google OAuth 2.0 PKCE, Supabase Email/Password & OTP, salted `scrypt` / `bcrypt` password security, JWT Bearer middleware, and IDOR prevention).
3. Guarantee non-functional reliability under large-scale concurrency (REST & WebSocket latency SLAs, rate-limiting resilience, Kubernetes HPA readiness, and bundle/PWA offline performance).
4. Ensure flawless UI/UX Usability across all 5 Themes (`Light`, `Red`, `Green`, `Black`, `Creamy`) and responsive viewports without contrast or layout defects.
5. Maintain full Requirements-to-Test-Case traceability and structured Defect Lifecycle governance suitable for enterprise engineering audits.

---

## 2. Scope of Testing

### 2.1 In-Scope Modules & Features
| Module ID | Module Name | Key Components / Files Under Test |
| :--- | :--- | :--- |
| `MOD-AUTH` | Authentication & Session Security | `components/AuthScreen.tsx`, `utils/supabase.ts`, `utils/authSecurity.ts`, `backend/security.ts` |
| `MOD-MATCH` | Match Setup, Squads & Toss | `components/MatchSetup.tsx`, `types.ts`, `App.tsx` |
| `MOD-SCORE` | Live Cricket Scoring Engine | `components/LiveScorer.tsx`, `utils/cricketLogic.ts`, `App.tsx` (`updateMatchState`, reactive All-Out engine) |
| `MOD-DASH` | Live Dashboard, WagonWheel & Analytics | `components/MatchDashboard.tsx`, `components/WagonWheel.tsx`, `components/MatchAnalytics.tsx`, `components/BallTimeline.tsx` |
| `MOD-TOURN` | Series & Tournament Management | `components/TournamentSetup.tsx`, `components/TournamentView.tsx`, `utils/tournamentLogic.ts` |
| `MOD-STATS` | Career Statistics & Achievement Badges | `utils/playerStats.ts`, `components/PlayersView.tsx`, `components/PlayerProfileView.tsx`, `components/PublicProfileView.tsx` |
| `MOD-RT` | Real-Time Broadcast & Spectator Sync | `utils/socket.ts`, `backend/server.ts`, `components/LiveScoreView.tsx`, `components/BroadcastOverlay.tsx` |
| `MOD-THEME` | 5-Theme System & Responsive UI | `index.html`, `App.tsx`, `components/Toast.tsx` |
| `MOD-INFRA` | Security Headers, Docker & Kubernetes | `.gitignore`, `.dockerignore`, `nginx.conf`, `vercel.json`, `Dockerfile`, `backend/Dockerfile`, `k8s/*.yaml` |

### 2.2 Out-of-Scope Items
- Third-party external infrastructure uptime guarantees (Google OAuth UI screens, Supabase managed PostgreSQL internal WAL replication, Vercel/Render physical datacenter routing).
- Live SMS delivery via Twilio (`phone: false` in current Supabase Auth settings; replaced with Supabase Email OTP).

---

## 3. Comprehensive Testing Strategy (Testing Types Applied)

| Testing Category | Testing Type | Purpose & Execution Method | Tooling / Artifacts |
| :--- | :--- | :--- | :--- |
| **Static & Build** | **Smoke & Build Verification** | Verify TypeScript strictness (`tsc --noEmit`), Vite production bundle generation (`vite build`), and zero missing imports on every commit. | `tsc`, `vite build`, GitHub Actions |
| **Functional** | **Unit Testing** | Validate pure cricket calculations (SR, Economy, Overs, MOTM, NRR, All-Out $N-1$ logic, Badges) using Boundary Value Analysis (BVA) & Equivalence Partitioning (EP). | `tests/01-functional-cricket-engine.test.ts` |
| **Functional** | **Integration Testing** | Test Frontend `authFetch` ↔ Express `requireAuth` JWT middleware ↔ Supabase REST / Socket.IO handshake and data isolation. | `tests/02-security-and-auth.test.ts` |
| **Functional** | **System & E2E Testing** | Validate full user journeys: Login → Setup → Toss → 1st Innings All-Out → 2nd Innings Chase → Trophy/MOTM → History & Career Stats sync. | Manual E2E Matrix + `qa/03-TEST_CASES.md` |
| **Change-Related** | **Regression & Retesting** | Confirm resolved bugs (Red theme modal contrast, Captain crown borders, Bowler card visibility, 4-player All-Out freeze, `mobile_no` SQL mismatch) never reoccur. | `tests/04-usability-regression-static.test.ts` |
| **Non-Functional** | **Security Testing** | Verify `scrypt` salted password hashing, `timingSafeEqual`, strong password policy, 401/403 IDOR prevention, CORS allowlisting, CSP headers, and `.gitignore` secrets hygiene. | `tests/02-security-and-auth.test.ts`, `tests/04-usability-regression-static.test.ts` |
| **Non-Functional** | **Performance, Load & Stress Testing** | Benchmark backend API latency (target p95 `< 200ms`), concurrent connection burst handling (`50+` parallel requests), and rate-limiter `429` threshold enforcement. | `tests/03-nonfunctional-performance-load.test.ts` |
| **Non-Functional** | **Usability & Accessibility (UX/A11y)** | Verify color contrast across all 5 themes (`Light`, `Red`, `Green`, `Black`, `Creamy`), modal hover states, responsive mobile/tablet/desktop viewports (`375px`, `768px`, `1440px`). | `tests/04-usability-regression-static.test.ts` + Browser UI Audit |
| **Non-Functional** | **Compatibility & Cross-Browser Testing** | Verify session persistence, PKCE redirects, and `crossBrowserStorage` fallback (`localStorage` → `sessionStorage` → memory) across Chrome, Edge, Firefox Strict, and Safari Private. | `tests/02-security-and-auth.test.ts` + Browser Matrix |
| **Non-Functional** | **Scalability & Infrastructure Testing** | Validate Docker multi-stage healthchecks, Kubernetes HPA (`2→6` replicas), PodDisruptionBudgets, and NetworkPolicies (`default-deny-all`). | `k8s/*.yaml`, `Dockerfile`, CI/CD |

---

## 4. Test Design Techniques Used
1. **Equivalence Partitioning (EP):** Grouping inputs into valid/invalid classes (e.g., Password strength scores `0–4`; Squad sizes `2–25`; Ball outcomes `0, 1, 2, 3, 4, 6`, `WD`, `NB`, `Wicket`).
2. **Boundary Value Analysis (BVA):** Testing exact edges:
   - $N$-player squad All-Out at exactly $N - 1$ wickets (e.g. `4` players → `3` wickets; `2` players → `1` wicket; `11` players → `10` wickets).
   - Password length boundaries (`7` chars = fail, `8` chars = pass, `128` chars = pass, `129` chars = fail).
   - Rate limiter threshold (`30` auth requests / 15m; `200` API requests / min).
   - Player badges thresholds (`49` vs `50` runs; `99` vs `100` runs; `3` vs `4` vs `5` wickets).
3. **State Transition Testing:** Match lifecycle states (`SETUP → TOSS → LIVE (Innings 1) → LIVE (Innings 2) → TIED (Super Over 3/4) → COMPLETED`).
4. **Error Guessing & Negative Testing:** Forged JWT tokens, `userId` mismatch IDOR payloads, XSS payloads in display names (`<script>`), disabled `localStorage` browsers, and missing DB columns.

---

## 5. Entry & Exit Criteria

### 5.1 Entry Criteria
- Feature code compiles cleanly (`npx tsc --noEmit` in `backend/` and `npm run build` in root).
- Test environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) and test ports are isolated (`127.0.0.1:4098`–`4099`).
- Previous critical blockers have assigned RCA and fix commits.

### 5.2 Exit Criteria (Release Sign-Off)
- **100%** of Priority `P0` (Critical) and `P1` (High) automated and manual test cases **PASS**.
- **0** open `Critical` or `High` severity bugs in `qa/04-BUG_TRACKING_LOG.md`.
- Automated QA suite passes (`npm test`) with 0 failed assertions.
- Security audit confirms zero tracked `.env`/secret files in Git and all protected API routes enforce JWT verification.

### 5.3 Suspension & Resumption Criteria
- **Suspension:** Testing pauses immediately if the build fails, Supabase Auth becomes unreachable, or a `Critical` (`S1`) blocker breaks match scoring persistence.
- **Resumption:** Resumes once the developer pushes a fix commit, CI build passes, and failing smoke/regression cases are re-verified.

---

## 6. Risk Analysis & Mitigation Matrix

| Risk ID | Risk Description | Likelihood | Impact | Mitigation Strategy |
| :--- | :--- | :---: | :---: | :--- |
| `RSK-01` | Render Free Tier cold-start latency after 15m inactivity | High | Medium | Implemented `/health` probe, decoupled instant Vercel CDN frontend, offline `localStorage` cache mirrors. |
| `RSK-02` | Privacy browsers blocking `localStorage` breaking Supabase OAuth PKCE | Medium | High | Built 3-tier `crossBrowserStorage` adapter (`localStorage` → `sessionStorage` → in-memory `Map`) in `utils/supabase.ts`. |
| `RSK-03` | Hardcoded or leaked Supabase/Backend secrets in Git or Docker images | Low | Critical | Multi-layer `.gitignore`, `.dockerignore`, runtime Kubernetes Secrets, and GitHub Actions Secrets injection. |
| `RSK-04` | Score desync or state corruption on rapid scoring / Undo / All-Out | Medium | High | Immutable deep clones in undo stack, reactive All-Out `useEffect` safety net, and authenticated Socket.IO updates. |
| `RSK-05` | Traffic spike during live local tournament broadcast | Medium | High | Rate-limiter middleware (`express`), Kubernetes HPA (`min 2` → `max 6` backend pods), and NetworkPolicy isolation. |

---

## 7. Large-Scale Growth & Enterprise QA Roadmap
To support scaling ARcricinfo from local club tournaments to **10,000+ concurrent scorers & spectators**:
1. **CI/CD Quality Gates:** Integrate `npm test` into `.github/workflows/ci-cd.yml` so PRs cannot merge unless all Unit, Security, and Regression tests pass.
2. **Distributed Rate Limiting & Caching:** Upgrade in-memory rate-limiter (`backend/security.ts`) to Redis-backed sliding windows (`rate-limiter-flexible` + Redis Adapter for Socket.IO) across multi-pod Kubernetes replicas.
3. **Browser E2E Automation:** Add Playwright headless browser tests running across Chromium, Firefox, and WebKit for visual regression screenshots on all 5 themes.
4. **Observability & Synthetic Monitoring:** Export Prometheus `/metrics` from Express and configure Grafana dashboards tracking p95 latency, WebSocket room counts, and Supabase error rates.
