# Comprehensive Test Case Repository — ARcricinfo

**Document ID:** `TC-ARCRIC-2026-v1.0` · **Total Documented Test Cases:** `30` · **Coverage:** Functional, Regression, Integration, Security, Performance/Load, Usability, Cross-Browser, Infrastructure

---

## Summary by Testing Type

| Testing Type | Test Case IDs | Priority Distribution |
| :--- | :--- | :--- |
| **Smoke & Sanity Testing** | `TC-SMK-001` – `TC-SMK-002` | P0: 2 |
| **Functional Testing (Cricket & Tournaments)** | `TC-FUNC-001` – `TC-FUNC-009` | P0: 5, P1: 4 |
| **Authentication & Integration Testing** | `TC-AUTH-001` – `TC-AUTH-004`, `TC-INT-001` | P0: 3, P1: 2 |
| **Regression Testing** | `TC-REG-001` – `TC-REG-005` | P0: 3, P1: 2 |
| **Security Testing (Non-Functional)** | `TC-SEC-001` – `TC-SEC-006` | P0: 5, P1: 1 |
| **Performance, Load & Stress Testing (Non-Functional)** | `TC-PERF-001` – `TC-PERF-003` | P1: 3 |
| **Usability, Theme & Accessibility Testing** | `TC-UI-001` – `TC-UI-004` | P1: 3, P2: 1 |
| **Compatibility, Cross-Browser & Infra Testing** | `TC-COMPAT-001` – `TC-COMPAT-002`, `TC-INFRA-001` – `TC-INFRA-002` | P1: 4 |

---

## 1. Smoke & Sanity Testing

### `TC-SMK-001` — Production Build & Bundle Integrity
- **Testing Type:** Smoke Testing | **Priority:** `P0` | **Module:** `MOD-INFRA`
- **Preconditions:** Dependencies installed (`npm ci`).
- **Steps:**
  1. Run `npx tsc --noEmit` inside `backend/`.
  2. Run `npm run build` in root workspace.
- **Expected Result:** Both TypeScript check and Vite production bundle succeed with exit code `0`, emitting `dist/index.html` and `dist/sw.js` PWA service worker.
- **Automation:** GitHub Actions + `npm run build`.

### `TC-SMK-002` — Backend Health Endpoint Availability
- **Testing Type:** Smoke Testing | **Priority:** `P0` | **Module:** `MOD-RT`
- **Steps:** Send `GET /health` and `GET /` to backend server.
- **Expected Result:** HTTP `200 OK` with JSON `{ status: 'ok', uptime: <number>, timestamp: <number> }`.
- **Automation:** `tests/02-security-and-auth.test.ts` & `tests/03-nonfunctional-performance-load.test.ts`.

---

## 2. Functional Testing (Cricket Engine, Scoring, Tournaments, Stats)

### `TC-FUNC-001` — Dynamic Squad All-Out Rule (Innings 1 — BVA $N=4$ Players)
- **Testing Type:** Functional / Boundary Value Analysis | **Priority:** `P0` | **Module:** `MOD-SCORE`
- **Preconditions:** Match started with `4` players per team, Innings 1 LIVE.
- **Test Data:** `squadSize = 4`, wickets taken = `3`.
- **Steps:**
  1. Select Striker, Non-Striker, and Bowler.
  2. Dismiss Striker #1 (`BOWLED`). Verify Striker modal opens (`2` batsmen remain).
  3. Select Striker #3. Dismiss Striker #2 (`CAUGHT`). Verify Striker modal opens (`1` bench batsman remains).
  4. Select Striker #4. Dismiss a batsman (3rd wicket falls).
- **Expected Result:** Because $N - 1 = 3$ wickets have fallen and 1 lone player cannot bat without a partner, `isAllOut` evaluates to `true`. `PlayerSelectModal` MUST NOT open. Innings transitions immediately to `currentInnings = 2`, batting/bowling flags flip, and `INNINGS_BREAK` animation shows `"<Team> All Out! Target: <runs+1>"`.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-002` — Dynamic Squad All-Out Rule (Innings 2 Chase Loss & Tie)
- **Testing Type:** Functional / State Transition | **Priority:** `P0` | **Module:** `MOD-SCORE`
- **Preconditions:** Innings 2 LIVE, `squadSize = 4`, Team A scored `30`.
- **Test Data:** Team B at `5/2`, loses 3rd wicket at score `5`.
- **Steps:** Record 3rd wicket in Innings 2.
- **Expected Result:** Match status immediately changes to `MatchStatus.COMPLETED`; `winningTeamId = teamA.id`; `WIN` overlay displays `"Team A WINS by 25 runs! (All Out)"`; match saves to history without prompting for next striker.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-003` — Legal & Extra Deliveries Scoring Math (WD, NB, Bye, Leg Bye)
- **Testing Type:** Functional | **Priority:** `P0` | **Module:** `MOD-SCORE`
- **Steps:**
  1. Bowl `1` legal dot ball, `1` four, `1` six.
  2. Bowl a Wide (`WD + 1` additional run) and a No-Ball (`NB + 4` off bat).
  3. Bowl a Bye (`B + 2`).
- **Expected Result:** Total legal balls = `4` (`0.4` overs). Wide & No-Ball do NOT increment `overs` legal ball count; Wide adds `1 + 1 = 2` extras; Bye increments team runs and extras without crediting batsman runs.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-004` — Strike Rate, Economy, Overs Formatting & Projected Score
- **Testing Type:** Functional / Unit | **Priority:** `P1` | **Module:** `MOD-SCORE`
- **Test Data:** `(runs=45, balls=30)`, `(runsConceded=24, balls=18)`, `(balls=14)`.
- **Expected Result:** `calculateStrikeRate(45, 30) === "150.00"`, `calculateEconomy(24, 18) === "8.00"`, `formatOvers(14) === "2.2"`, zero division returns `"0.00"` or `"0"`.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-005` — Man of the Match (MOTM) Selection Logic
- **Testing Type:** Functional | **Priority:** `P1` | **Module:** `MOD-SCORE`
- **Preconditions:** Completed match with `winningTeamId` set.
- **Expected Result:** `determineManOfTheMatch(match)` selects the highest-scoring impact player exclusively from the **winning** team (even if a losing player has higher raw stats).
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-006` — Tied Match Super Over Trigger & Resolution
- **Testing Type:** Functional / State Transition | **Priority:** `P1` | **Module:** `MOD-SCORE`
- **Expected Result:** Equal scores after Innings 2 set `MatchStatus.TIED` and present `SuperOverInterface`; Innings 3 & 4 track `superOverRuns`, `superOverWickets`, and `superOverBalls` with max 2 wickets (or `squadSize - 1` if smaller).
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-007` — League Tournament Fixture Generation & NRR Points Table
- **Testing Type:** Functional | **Priority:** `P1` | **Module:** `MOD-TOURN`
- **Test Data:** `4` teams (`Warriors`, `Titans`, `Royals`, `Kings`).
- **Expected Result:** `generateLeagueFixtures` produces $\binom{4}{2} = 6$ unique round-robin matches. Completing a match awards `2` points to winner, `1` each on tie, updates `runsFor/ballsFor` and sorts `pointsTable` descending by `points` then `nrr`. After all 6 fixtures complete, IPL-style playoffs (`Qualifier 1`, `Eliminator`, `Qualifier 2`, `Final`) auto-generate.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-008` — Knockout Tournament Bracket Advancement
- **Testing Type:** Functional | **Priority:** `P1` | **Module:** `MOD-TOURN`
- **Test Data:** `4` teams (`Semi-Final 1`, `Semi-Final 2`).
- **Expected Result:** Completing Round 1 advances both winners to Round 2 (`Final`), and completing Final sets `status = 'COMPLETED'` and populates `champion`.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

### `TC-FUNC-009` — Career Stats Aggregation & Badge Thresholds (BVA)
- **Testing Type:** Functional / BVA | **Priority:** `P1` | **Module:** `MOD-STATS`
- **Test Data:** Player with `100` runs (`1` century), `55` runs (`1` fifty), `5` wickets in one match, `10` catches.
- **Expected Result:** Awards `Centurion` (`GOLD`), `Off the Mark` (`BRONZE`), `Five-For Hero` (`GOLD`), `Safe Hands` (`SILVER`), and computes best bowling `5/<min_runs>`.
- **Automation:** `tests/01-functional-cricket-engine.test.ts`.

---

## 3. Authentication & Integration Testing

### `TC-AUTH-001` — Google OAuth 2.0 PKCE Authorization Flow
- **Testing Type:** Integration / Auth | **Priority:** `P0` | **Module:** `MOD-AUTH`
- **Steps:** Trigger `supabase.auth.signInWithOAuth({ provider: 'google' })` with `flowType: 'pkce'`.
- **Expected Result:** Generates S256 `code_challenge`, persists `code_verifier` in `crossBrowserStorage`, redirects cleanly to `https://accounts.google.com/...`, and upon return cleans URL params (`?code=` / `#access_token=`).
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-AUTH-002` — Email & Password Registration with Confirmation Flow
- **Testing Type:** Functional / Integration | **Priority:** `P0` | **Module:** `MOD-AUTH`
- **Steps:** Sign up with valid name, email, and strong password (`Cricket@2026!`).
- **Expected Result:** Rejects weak passwords on client; calls `supabase.auth.signUp` with `emailRedirectTo: window.location.origin`; transitions to `VERIFY_EMAIL` screen with **Resend Verification Email** option if confirmation is enabled.
- **Automation:** `tests/02-security-and-auth.test.ts` + Manual E2E.

### `TC-AUTH-003` — Passwordless Email OTP Login Flow
- **Testing Type:** Functional / Integration | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Steps:** Switch Sign In tab to **Email OTP Code**, enter email, submit `signInWithOtp`, enter 6-digit code (`verifyOtp`).
- **Expected Result:** Sends real OTP via Supabase Auth and verifies token without hardcoded/mock passwords.
- **Automation:** Manual E2E with live email inbox.

### `TC-AUTH-004` — Password Recovery (`PASSWORD_RECOVERY`) & In-App Reset
- **Testing Type:** Integration | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Steps:** Click **Forgot password?**, open recovery link from email, enter new strong password (`RESET_PASSWORD` mode).
- **Expected Result:** `onAuthStateChange` catches `PASSWORD_RECOVERY`, keeps AuthModal open via `isRecoveryFlowRef`, updates password via `supabase.auth.updateUser({ password })`, and signs user in cleanly.

### `TC-INT-001` — End-to-End Authenticated REST Sync (`authFetch` ↔ Express `requireAuth` ↔ Supabase)
- **Testing Type:** Integration | **Priority:** `P0` | **Module:** `MOD-RT`
- **Expected Result:** All protected `utils/db.ts` calls attach `Authorization: Bearer <access_token>`; backend `requireAuth` calls `supabase.auth.getUser(token)`, injects verified `req.authUserId`, and creates user-scoped Supabase client.
- **Automation:** `tests/02-security-and-auth.test.ts`.

---

## 4. Regression Testing

### `TC-REG-001` — Catch/Fielder Modal Hover Text Visibility in Red Theme (`BUG-005`)
- **Testing Type:** Regression | **Priority:** `P0` | **Module:** `MOD-THEME`
- **Steps:** Enable Red theme, click `OUT` → `Caught` → `Next`, hover over each fielder row in "Who took the catch?".
- **Expected Result:** Background highlights with crimson accent tint (`rgba(225, 29, 72, 0.25)` or `bg-accent/15`) and text remains crisp light rose `#FFF1F2` (never white-on-white washout).
- **Automation:** `tests/04-usability-regression-static.test.ts`.

### `TC-REG-002` — Bowler Card Visibility Across All 5 Themes (`BUG-003`)
- **Testing Type:** Regression | **Priority:** `P0` | **Module:** `MOD-THEME`
- **Expected Result:** Active bowler row in `MatchDashboard.tsx` uses theme-adaptive `bg-accent/10` + `BOWLING` pill rather than washed-out `bg-blue-50`.
- **Automation:** `tests/04-usability-regression-static.test.ts`.

### `TC-REG-003` — Captain Crown Contrast & First/Last Player Ring Clipping (`BUG-004`)
- **Testing Type:** Regression | **Priority:** `P1` | **Module:** `MOD-MATCH`
- **Expected Result:** `MatchSetup.tsx` squad container has `p-1.5` padding so focus rings on Player #1 and Player #$N$ are never clipped; selected Captain crown renders bright gold gradient contrast.
- **Automation:** `tests/04-usability-regression-static.test.ts`.

### `TC-REG-004` — 4-Player Squad Stalling on "Select Striker" When 3 Wickets Down (`BUG-006`)
- **Testing Type:** Regression | **Priority:** `P0` | **Module:** `MOD-SCORE`
- **Expected Result:** Reactive `useEffect` and `updateMatchState` enforce `maxWickets = squadSize - 1`, never rendering `PlayerSelectModal` when 3 wickets have fallen in a 4-player team.
- **Automation:** `tests/01-functional-cricket-engine.test.ts` + `tests/04-usability-regression-static.test.ts`.

### `TC-REG-005` — Google Sign-In "Recommended" Badge Overlap & `mobile_no` Schema Error (`BUG-001`, `BUG-007`)
- **Testing Type:** Regression | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Expected Result:** `AuthScreen.tsx` aligns Google button text and `Recommended` pill side-by-side via flexbox (`justify-between`) at 320px–1440px widths; `/api/profile` upsert writes only existing `user_profiles` columns (`id, name, email, avatar, updated_at`).
- **Automation:** `tests/04-usability-regression-static.test.ts`.

---

## 5. Non-Functional Testing — Security

### `TC-SEC-001` — Password Strength Policy Enforcement (EP & BVA)
- **Testing Type:** Security Testing | **Priority:** `P0` | **Module:** `MOD-AUTH`
- **Test Data:** `""`, `"123456"`, `"weakpass"`, `"MOCK_MOBILE_PASSWORD_2025"`, `"Cricket@2026!"`.
- **Expected Result:** Weak/common passwords fail both `evaluatePasswordStrength` (client) and `/api/auth/validate-password` (server HTTP `400`); `"Cricket@2026!"` returns `score: 4`, `isValid: true`, HTTP `200`.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-SEC-002` — Salted `scrypt` Password Hashing & Constant-Time Verification
- **Testing Type:** Security Testing | **Priority:** `P0` | **Module:** `MOD-AUTH`
- **Expected Result:** `hashPassword` generates unique 16-byte CSPRNG salts per call (`scrypt$16384$8$1$...`); `verifyPassword` uses `crypto.timingSafeEqual` and rejects tampered hashes or wrong passwords.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-SEC-003` — Broken Access Control / Missing & Forged JWT Rejection
- **Testing Type:** Security Testing | **Priority:** `P0` | **Module:** `MOD-RT`
- **Steps:** Request `/api/matches`, `/api/profile`, `/api/teams`, `/api/auth/session` with missing `Authorization` header and with `Bearer forged.jwt.token`.
- **Expected Result:** All protected routes return HTTP `401 Unauthorized` without touching database records.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-SEC-004` — Unauthenticated Socket.IO Score Manipulation Prevention
- **Testing Type:** Security Testing | **Priority:** `P0` | **Module:** `MOD-RT`
- **Steps:** Connect a Socket.IO client without a JWT token and emit `push_score_update`.
- **Expected Result:** Server treats socket as read-only spectator, refuses broadcast, and emits `auth_error`.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-SEC-005` — HTTP Security Headers, CSP & CORS Origin Whitelisting
- **Testing Type:** Security Testing | **Priority:** `P0` | **Module:** `MOD-INFRA`
- **Expected Result:** Express emits `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, removes `X-Powered-By`, and rejects untrusted origins like `https://evil-attacker.com`. `nginx.conf` enforces strict Content-Security-Policy.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-SEC-006` — Secret & Credential Hygiene in Git / Docker
- **Testing Type:** Security Testing | **Priority:** `P1` | **Module:** `MOD-INFRA`
- **Expected Result:** `.gitignore` and `.dockerignore` block `.env`, `.env.local`, `backend/.env`, `k8s/secret-*.yaml`, `*.pem`, `*.key`; `git ls-files` contains zero env/secret files.
- **Automation:** `tests/04-usability-regression-static.test.ts`.

---

## 6. Non-Functional Testing — Performance, Load & Stress

### `TC-PERF-001` — API Response Time SLA Benchmark
- **Testing Type:** Performance Testing | **Priority:** `P1` | **Module:** `MOD-RT`
- **Steps:** Fire `30` sequential `GET /health` requests and measure p50, p95, and max latency.
- **Expected Result:** p95 response latency `< 100ms` locally (`< 200ms` SLA threshold).
- **Automation:** `tests/03-nonfunctional-performance-load.test.ts`.

### `TC-PERF-002` — Concurrent Burst Load & Stability Test
- **Testing Type:** Load & Concurrency Testing | **Priority:** `P1` | **Module:** `MOD-RT`
- **Steps:** Dispatch `50` simultaneous HTTP requests against `/health` and `/api/auth/validate-password` concurrently via `Promise.all`.
- **Expected Result:** `100%` of requests succeed (HTTP `200`/`400` valid responses, `0` ECONNRESET/5xx errors) within `< 2000ms` total burst duration.
- **Automation:** `tests/03-nonfunctional-performance-load.test.ts`.

### `TC-PERF-003` — Auth Rate Limiter Stress & `429` Enforcement
- **Testing Type:** Stress / Security Load Testing | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Steps:** Send `35` rapid consecutive requests to `/api/auth/validate-password` (limit: `30` per 15m window).
- **Expected Result:** Requests `1–30` return normal status; requests `31–35` are throttled with HTTP `429 Too Many Requests` and a valid `Retry-After` header.
- **Automation:** `tests/03-nonfunctional-performance-load.test.ts`.

---

## 7. Usability, Theme, Cross-Browser & Infrastructure Testing

### `TC-UI-001` — 5-Theme Switching & Persistence (`Light`, `Red`, `Green`, `Black`, `Creamy`)
- **Testing Type:** Usability Testing | **Priority:** `P1` | **Module:** `MOD-THEME`
- **Expected Result:** Selecting any of the 5 themes updates `data-theme`, persists in `arcricinfo_theme` `localStorage`, survives full logout, and keeps `light` as default.
- **Automation:** `tests/04-usability-regression-static.test.ts`.

### `TC-UI-002` — Modal Accessibility & Contrast Verification Across Themes
- **Testing Type:** Usability / A11y Testing | **Priority:** `P1` | **Module:** `MOD-THEME`
- **Expected Result:** `Wicket`, `Fielder Picker`, `Extras`, and `PlayerSelectModal` use contrast-safe theme accents, clear `OUT` / `Bowled Last Over` badges, and visible focus/hover states.
- **Automation:** `tests/04-usability-regression-static.test.ts`.

### `TC-UI-003` — Mobile & Desktop Responsive Viewport Layout (`375px`, `768px`, `1440px`)
- **Testing Type:** Usability Testing | **Priority:** `P2` | **Module:** `MOD-THEME`
- **Expected Result:** Scoring pad buttons, scoreboard cards, navbar theme selector, and auth modals render cleanly with zero horizontal overflow across mobile, tablet, and desktop widths.

### `TC-UI-004` — XSS Input Sanitization on User Display Names
- **Testing Type:** Security / Usability | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Expected Result:** `sanitizeDisplayText("<script>alert(1)</script>Roshan")` strips angle brackets and truncates to max length.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-COMPAT-001` — Cross-Browser Storage Fallback (Safari Private / Firefox Strict)
- **Testing Type:** Compatibility Testing | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Steps:** Simulate throwing `localStorage` and `sessionStorage` errors; store and retrieve session keys via `crossBrowserStorage`.
- **Expected Result:** Gracefully falls back to `sessionStorage` then in-memory `Map` without crashing OAuth PKCE code verification.
- **Automation:** `tests/02-security-and-auth.test.ts`.

### `TC-COMPAT-002` — Multi-Tab Session & Sign-Out Synchronization
- **Testing Type:** Compatibility / Cross-Browser | **Priority:** `P1` | **Module:** `MOD-AUTH`
- **Expected Result:** Signing out in Tab A fires `storage` event on `AUTH_STORAGE_KEY` causing Tab B to clear `authUser` and socket tokens immediately; "Sign Out Across All Browsers" invokes `signOut({ scope: 'global' })`.

### `TC-INFRA-001` — Docker Multi-Stage Build & Compose Configuration Audit
- **Testing Type:** Infrastructure Testing | **Priority:** `P1` | **Module:** `MOD-INFRA`
- **Expected Result:** Root `Dockerfile`, `backend/Dockerfile`, and `docker-compose.yml` define `HEALTHCHECK`, copy all runtime files (`security.ts` included), and expose ports `80` / `4000` cleanly.
- **Automation:** `tests/04-usability-regression-static.test.ts`.

### `TC-INFRA-002` — Kubernetes Production Readiness & Network Isolation Audit
- **Testing Type:** Infrastructure / Scalability Testing | **Priority:** `P1` | **Module:** `MOD-INFRA`
- **Expected Result:** `k8s/` manifests include Namespace, ConfigMap, Frontend/Backend Deployments with liveness/readiness probes, HPA (`minReplicas >= 2`), PDB (`minAvailable: 1`), Ingress WebSocket upgrade annotations, and `default-deny-all` NetworkPolicy.
- **Automation:** `tests/04-usability-regression-static.test.ts`.
