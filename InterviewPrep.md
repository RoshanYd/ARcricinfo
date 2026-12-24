# 🎯 ARcricinfo — Complete Interview Preparation Guide

> **Purpose:** Everything you need to explain **ARcricinfo** confidently in **Software Development**, **Full-Stack**, and **Associate Quality Assurance (QA) / SDET** interviews — covering **what** was used, **why** it was chosen, **how** it works under the hood, **when** to use each pattern, real bugs fixed (STAR stories), and **simple, crisp answers** to expected interview questions.

---

## 📌 1. How to Introduce the Project (30-Second & 2-Minute Pitch)

### 30-Second Pitch (QA / Developer Interview)
> *"I built and tested **ARcricinfo**, a full-stack real-time cricket scoring, tournament management, and analytics web platform built with **React 19, TypeScript, Vite PWA, Node.js/Express, Socket.IO, and Supabase (PostgreSQL + Auth)**. It supports dynamic squad sizes with authentic cricket rules, a 5-theme responsive UI, OAuth 2.0 PKCE + Google Sign-In, live spectator WebSocket broadcasting, Docker/Kubernetes containerization, and a full **IEEE 829 QA suite** with 23 automated Functional, Security, Performance/Load, and Regression tests integrated into GitHub Actions."*

### Key Highlights to Drop Early in Any Interview
1. **Scale-Ready Architecture:** Zero-cost live deployment on **Vercel (CDN)** + **Render (WebSockets)** alongside production **Docker** multi-stage images and **Kubernetes** (`HPA`, `PDB`, `NetworkPolicy`).
2. **Real Security:** Upgraded from prototype auth to **Google OAuth 2.0 PKCE (`S256`)**, cross-browser storage fallback (`localStorage` → `sessionStorage` → memory), **JWT verification (`requireAuth`)**, **salted `scrypt`** password hashing, **rate limiting (`429`)**, and **CORS/CSP headers**.
3. **Enterprise QA Rigor:** Built an **IEEE 829 Test Plan**, **RTM**, **38 Test Case rows** (Markdown + CSV), **Bug Tracking & RCA Register**, and an automated **Node test runner** passing **23/23** tests (`p95 = 3.77ms`, `50` concurrent burst in `55.45ms`).

---

## 🧱 2. Complete Tech Stack — What, Why, How & When

### A. Frontend Libraries & Tools ([`package.json`](./package.json))

| Technology / Library | What It Is | Why We Used It | How It Works in ARcricinfo | When to Choose It |
| :--- | :--- | :--- | :--- | :--- |
| **React `^19.2.0`** | Component-based UI library | Reactive UI updates are essential when every ball changes batting scores, bowling figures, CRR/RRR, and modals simultaneously. | `App.tsx` holds centralized `match`, `history`, `tournaments`, and `authUser` states and passes handlers to modular views (`LiveScorer`, `MatchDashboard`, `TournamentView`). | Interactive, state-heavy single-page web applications (SPAs). |
| **TypeScript `~5.8.2`** | Statically typed superset of JavaScript | Prevents cricket scoring bugs (e.g. mixing `wickets` with `overs`, invalid `DismissalType`, missing fields) at compile time. | `types.ts` defines strict enums (`MatchStatus`, `DismissalType`, `ExtraType`, `AppTheme`) and interfaces (`Match`, `Team`, `Player`, `Ball`, `Tournament`). | Any medium/large codebase or team project where data correctness matters. |
| **Vite `^6.2.0`** | Next-gen frontend build tool & dev server | Near-instant Hot Module Replacement (HMR) during dev and optimized Rollup production bundling (`dist/`). | `vite.config.ts` serves locally on port `3001`, injects env variables, and bundles ES modules for production. | Modern React/TS SPAs (faster than legacy Webpack/Create React App). |
| **vite-plugin-pwa `^1.2.0`** | Progressive Web App plugin | Cricket grounds often have weak mobile networks; PWA caches core assets offline and lets users install the app on phones. | Generates `manifest.webmanifest` and `dist/sw.js` (Workbox) in `vite.config.ts`. | Field/mobile web apps needing installability & offline shell caching. |
| **Tailwind CSS** (via CDN in `index.html`) | Utility-first CSS framework | Rapid UI prototyping + custom CSS overrides for our **5-Theme Suite** (`light`, `red`, `green`, `black`, `creamy`). | `index.html` configures semantic colors (`primary`, `accent`, `highlight`, `success`) and scopes theme CSS overrides via `html[data-theme="..."]`. | Fast responsive layouts without bloated CSS files. |
| **Lucide-React `^0.554.0`** | Lightweight SVG icon set | Crisp, consistent vector icons (`Trophy`, `ShieldCheck`, `Palette`, `Users`, `Activity`) with tree-shaking. | Imported per component so unused icons are dropped from production JS. | Clean, uniform UI iconography across React apps. |
| **Recharts `^3.8.1`** | Composable React charting library | Visualize cricket analytics (Manhattan bar charts, Worm cumulative runs graphs, career form) responsively. | `MatchAnalytics.tsx` processes `match.balls` by over into `<ResponsiveContainer>`, `<LineChart>`, and `<BarChart>`. | Data dashboards & interactive SVG charts inside React. |
| **html2canvas `^1.4.1` & jsPDF `^4.2.1`** | DOM-to-Image & PDF generator | Users want downloadable PNG/PDF match scorecards to share on WhatsApp or print. | `ShareScorecard.tsx` captures a styled DOM card ref into a 2x PNG via `html2canvas` and triggers native Web Share or PDF export. | Client-side certificate/invoice/scorecard downloads with zero server load. |
| **date-fns `^4.1.0`** | Lightweight date utility library | Safe date formatting and scheduling timestamps without heavy Moment.js bundle size. | Used for tournament & scheduled match timestamps. | Modular date formatting/calculations in JS/TS. |
| **socket.io-client `^4.8.3`** | Real-time WebSocket client | Instant ball-by-ball scoreboard & milestone sync from Scorer to Spectators & OBS Broadcast overlays. | `utils/socket.ts` connects to `BACKEND_URL`, attaches JWT via `auth: { token }`, and listens for `match_state_updated` and `match_milestone`. | Low-latency bi-directional real-time updates (live sports, chat, notifications). |
| **@supabase/supabase-js `^2.97.0`** | Official Supabase client SDK | Connects frontend directly to Supabase GoTrue Auth (Google OAuth PKCE, Email OTP, Password login/reset). | Configured in `utils/supabase.ts` with `flowType: 'pkce'`, `autoRefreshToken: true`, and custom `crossBrowserStorage`. | Rapid, secure Auth + PostgreSQL apps without managing auth servers from scratch. |

---

### B. Backend, Security & Real-Time Stack ([`backend/`](./backend))

| Technology / File | What It Is | Why We Used It | How It Works |
| :--- | :--- | :--- | :--- |
| **Node.js `v22` + Express `^5.2.1`** | Lightweight REST API framework | Handles protected CRUD routes (`/api/matches`, `/api/teams`, `/api/tournaments`, `/api/profile`), health checks, and CORS/security middleware. | `backend/server.ts` attaches middleware (`securityHeadersMiddleware`, `cors`, `apiLimiter`, `requireAuth`) and serves REST + Socket.IO on the same HTTP server (`PORT=4000`). |
| **Socket.IO `^4.8.3`** | WebSocket + HTTP long-polling server | Lets scorers push live ball events to a match room (`match_<id>`) in milliseconds and auto-persists snapshots to `live_matches`. | Spectators join rooms read-only; scorers must pass a valid Supabase JWT in `socket.handshake.auth.token` to emit `push_score_update` or `match_milestone`. |
| **tsx `^4.21.0`** | TypeScript execution engine | Runs `.ts` backend files and Node's built-in test runner directly without slow manual compile steps. | Used for `npm start`, Docker runtime, and `npm test` (`node backend/node_modules/tsx/dist/cli.mjs --test ...`). |
| **`cors` & `dotenv`** | Origin control & env loader | `dotenv` keeps secrets out of code; `cors` restricts browser access to trusted domains (`localhost`, `*.vercel.app`, `*.onrender.com`, `*.netlify.app`). | Implemented in `isAllowedOrigin()` inside `backend/security.ts`. |
| **Node `crypto` (`scrypt`, `timingSafeEqual`, `randomBytes`)** | Built-in cryptography module | Zero-dependency, FIPS/industry-standard password hashing without native `bcrypt` C++ build issues across Windows/Alpine Docker. | `hashPassword()` generates a 16-byte CSPRNG salt and hashes with `scrypt` (`N=16384, r=8, p=1`); `verifyPassword()` compares hashes in constant time. |

---

### C. Database, Hosting & DevOps Stack

| Tool / File | Role in Project | Simple Explanation |
| :--- | :--- | :--- |
| **Supabase (PostgreSQL + Auth)** | Managed cloud database & identity provider | Stores `user_profiles`, `matches`, `players`, `teams`, `tournaments`, `series`, `live_matches`, and manages Google OAuth + `bcrypt` user credentials. |
| **Docker (`Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`)** | Containerization & multi-stage builds | **Why multi-stage?** Stage 1 builds React (`node:20-alpine`); Stage 2 copies *only* static HTML/JS into `nginx:1.27-alpine` (~25MB image, zero source code or secrets baked in). |
| **Nginx (`nginx.conf`)** | Production web server & reverse proxy | Serves static assets with `1y` cache headers, handles React SPA fallback (`try_files $uri /index.html`), `/healthz` probe, Gzip, and CSP/security headers. |
| **Kubernetes (`k8s/*.yaml`)** | Container orchestration for scale | 10 manifests providing `Namespace`, `ConfigMap`, `Secret` template, rolling zero-downtime `Deployments` with liveness/readiness probes, `ClusterIP` services, WebSocket-enabled `Ingress`, `HPA` autoscaling (`2→6` pods), `PDB`, and `default-deny-all` `NetworkPolicy`. |
| **Vercel + Render (100% Free Prod)** | Cloud deployment | **Vercel** serves the React PWA globally (`0s` cold start); **Render** runs the persistent Node.js + Socket.IO server (`vercel.json`, `render.yaml`, `DEPLOY_FREE.md`). |
| **GitHub Actions (`.github/workflows/ci-cd.yml`)** | CI/CD Pipeline | Runs `qa-quality-gate` (`tsc --noEmit` + `npm test`) → builds & pushes Docker images to `ghcr.io` → deploys to Kubernetes on `main`. |

---

## ⚙️ 3. Core Architecture & Business Logic Deep-Dive

### 1. Cricket Scoring Engine (`App.tsx`, `utils/cricketLogic.ts`, `components/LiveScorer.tsx`)
- **State Snapshot Undo Stack:** Before every ball or player selection, `saveStateForUndo()` pushes a deep clone (`JSON.parse(JSON.stringify(match))`) onto `undoStack`. Clicking **Undo** restores exact runs, overs, wickets, batter stats, and striker positions cleanly.
- **Extras Logic:**
  - **Wide (`WD`) / No-Ball (`NB`):** Add `1` penalty run + any runs run/hit; do **not** increment legal ball count (`battingTeam.overs` or `bowler.oversBowled`).
  - **Bye (`B`) / Leg-Bye (`LB`):** Increment legal ball count and team extras, **without** crediting batsman runs.
- **Dynamic Squad $N-1$ All-Out Rule (Major Bug Fix — `BUG-006`):**
  - *Rule:* In cricket, 2 batters must be on the pitch (striker & non-striker). With $N$ players per team (configurable from `2` to `25`), after $N - 1$ wickets fall, 1 batter remains with no partner — the team is **ALL OUT**.
  - *Implementation:* Both `updateMatchState()` and a reactive `useEffect` compute `maxWicketsForSquad = Math.max(1, squadSize - 1)` (capped at `2` in Super Over). Modal rendering checks `currentWickets >= maxWickets` and `availableStrikers.length > 0` before ever showing `PlayerSelectModal`.
- **Man of the Match (`determineManOfTheMatch`):** Scores players exclusively on the **winning team**: `1 pt/run`, `+2/four`, `+3/six`, `+20` for 50+, `+20/wicket`, `+20` for 3W haul, `+10` for economy `< 6.0` (min 2 overs), plus higher Super Over weight (`2x` runs, `25x` wickets).

### 2. Tournament & Analytics Engines (`utils/tournamentLogic.ts`, `utils/playerStats.ts`)
- **League Mode:** `generateLeagueFixtures()` builds $\frac{N(N-1)}{2}$ round-robin matches. After each match, `processMatchResult()` updates Net Run Rate:
  $$\text{NRR} = \frac{\text{Runs For}}{\text{Overs For}} - \frac{\text{Runs Against}}{\text{Overs Against}}$$
  and sorts the table by `points DESC, nrr DESC`. When Round 1 finishes with $\ge 4$ teams, it automatically generates **IPL-style Playoffs** (`Qualifier 1`, `Eliminator`, `Qualifier 2`, `Final`).
- **Knockout Mode:** Shuffles teams, creates `Quarter-Final`/`Semi-Final`/`Final` brackets, and advances winners round-by-round until `champion` is crowned.
- **Career Stats & Badges (`playerStats.ts`):** Normalizes names (`trim().toLowerCase().replace(/\s+/g, '_')`) to aggregate runs, batting average, strike rate, bowling economy, `5W` hauls, and unlocks tiered badges (`BRONZE`, `SILVER`, `GOLD`, `PLATINUM`) using exact Boundary Value checks.

### 3. Authentication, Cryptography & Security (`AuthScreen.tsx`, `utils/supabase.ts`, `backend/security.ts`, `backend/server.ts`)
1. **Why OAuth 2.0 PKCE (`S256`) instead of Implicit Flow?**
   - In Implicit Flow, `access_token` arrives in the browser URL hash (`#access_token=...`), making it vulnerable to browser history leaks or XSS.
   - In **PKCE** (Proof Key for Code Exchange), the client generates a random `code_verifier`, hashes it via SHA-256 (`code_challenge`), receives a short-lived `?code=`, and exchanges it securely with the stored `code_verifier`.
2. **Cross-Browser Auth Resilience (`utils/supabase.ts`):**
   - Safari Private Browsing or Firefox Strict Tracking Protection can throw errors on `localStorage`. Our `crossBrowserStorage` adapter tries `localStorage` → `sessionStorage` → in-memory `Map` so login never breaks.
   - Cross-tab sync: A `window.addEventListener('storage', ...)` listener on `AUTH_STORAGE_KEY` signs out all open tabs if one tab logs out, and `ProfileView` provides **Sign Out Across All Browsers & Devices** (`supabase.auth.signOut({ scope: 'global' })`).
3. **Backend Defense-in-Depth (`backend/security.ts` & `backend/server.ts`):**
   - **JWT Verification (`requireAuth`)**: Validates `Authorization: Bearer <token>` via `supabase.auth.getUser(token)` and compares requested `userId` against the token's `user.id` (`403 Forbidden` on mismatch — stops **IDOR** attacks).
   - **Socket Authentication**: Scorers must authenticate during handshake to emit score updates; unauthenticated clients stay read-only spectators and receive `auth_error` if they try to push scores.
   - **Rate Limiting (`createRateLimiter`)**: Sliding-window limiter (`200 req/min` on `/api`, `30 req/15 min` on `/api/auth/*`) returning HTTP `429` + `Retry-After`.
   - **Secret Hygiene**: `.gitignore` and `.dockerignore` exclude `.env`, `.env.local`, `backend/.env`, `k8s/secret-*.yaml`, `*.pem`, `*.key`.

### 4. UI Usability & 5-Theme System (`index.html`, `App.tsx`)
- **5 Themes:** `Light` (default), `Red` (Crimson), `Green` (Pitch Turf), `Black` (OLED Midnight), `Creamy` (Vintage Test Ivory).
- Stored in `localStorage` (`arcricinfo_theme`) and intentionally preserved on logout so user preference isn't lost.
- Custom hover overrides inside `index.html` + `bg-accent/15` styling on modals guarantee high contrast (`no white-on-white text washout`) across all themes.

---

## 🧪 4. Software Testing & QA Deep-Dive (For Associate QA / SDET Interviews)

### STLC Followed in ARcricinfo
1. **Requirement Analysis** → Mapped 15 core product requirements in [`qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md`](./qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md).
2. **Test Planning** → Authored IEEE 829 Master Test Plan ([`qa/01-TEST_PLAN.md`](./qa/01-TEST_PLAN.md) & [`.csv`](./qa/01-TEST_PLAN.csv)) defining scope, risks, test types, and Exit Criteria.
3. **Test Case Design** → Created 38 Test Case rows across 30 core scenarios ([`qa/03-TEST_CASES.md`](./qa/03-TEST_CASES.md) & [`.csv`](./qa/03-TEST_CASES.csv)) using **EP, BVA, State Transition, and Negative/Error Guessing**.
4. **Test Execution & Automation** → Built `tests/*.test.ts` running under `npm test`:
   - `23 / 23` automated tests passed across `6` suites (`0` failed, `0` skipped) in `~3.4–3.6s`.
   - Performance observed: `/health` latency `p50 = 1.57ms`, `p95 = 3.77ms` (well below `< 200ms` SLA); `50` concurrent requests completed in `55.45ms` with `0` errors; auth rate limiter blocked requests `31–35` with HTTP `429`.
5. **Defect Tracking & Reporting** → Logged `8` defects with full RCA & fix commit traceability ([`qa/04-BUG_TRACKING_LOG.md`](./qa/04-BUG_TRACKING_LOG.md)) and issued release sign-off ([`qa/05-QA_EXECUTION_REPORT.md`](./qa/05-QA_EXECUTION_REPORT.md)).

### 🌟 STAR Stories (Real Bugs You Fixed — Tell These in Interviews!)

1. **Critical Functional Bug (`BUG-006`): 4-Player Squad Stalled Instead of All Out**
   - **Situation:** In matches configured with 4 players per side, after 3 wickets fell (`5/3`), the app kept popping up "Select Striker" instead of ending the innings.
   - **Task:** Enforce authentic cricket rules for dynamic squad sizes (2–25 players) across Innings 1, Innings 2, and Super Overs.
   - **Action:** Found `wicketsLimit` was hardcoded to `10`. Replaced it with `Math.max(1, squadSize - 1)`, guarded `PlayerSelectModal` when no bench partners remain, and added a reactive `useEffect` rule engine + BVA unit tests (`2`, `4`, `11` players).
   - **Result:** Teams with any squad size now automatically conclude as All Out at $N-1$ wickets and declare the winner/target cleanly.

2. **Critical Security Bug (`BUG-007`): Mock OTP Hardcoded Password & Unauthenticated API (IDOR)**
   - **Situation:** Mobile login used a client-side mock OTP and hardcoded password (`MOCK_MOBILE_PASSWORD_2025`), backend routes accepted arbitrary `userId` query params without verifying JWTs, and `user_profiles` failed with PostgreSQL error `42703` (`mobile_no` missing).
   - **Task:** Secure end-to-end authentication, cross-browser sessions, and API authorization.
   - **Action:** Migrated to real Supabase Email/Password + Email OTP + `PASSWORD_RECOVERY`, enforced strong password rules + salted `scrypt`, added Bearer JWT `requireAuth` middleware blocking IDOR spoofing (`401`/`403`), authenticated Socket.IO handshakes, and fixed the `/api/profile` schema payload.
   - **Result:** Verified live against Supabase Auth (`google: true`, PKCE `S256`) and automated security tests blocking all unauthenticated/forged calls with HTTP `401`.

3. **High UI/Usability Regression (`BUG-005` & `BUG-003`): White-on-White Text Washout in Red Theme**
   - **Situation:** Under the Red theme, hovering fielders in "Who took the catch?" or viewing the active bowler card rendered white text over bright white/light-blue backgrounds.
   - **Task:** Make all 5 themes (`Light`, `Red`, `Green`, `Black`, `Creamy`) 100% readable across every table and modal.
   - **Action:** Replaced hardcoded `bg-blue-50` / `hover:bg-blue-50` with theme-adaptive `bg-accent/15` styles, added universal hover CSS overrides in `index.html`, and added static regression checks in `tests/04-usability-regression-static.test.ts`.
   - **Result:** Zero unreadable text defects across all 5 themes.

---

## 💬 5. Top Interview Q&A (Simple & Crisp Answers)

### Section A: General & Architecture
**Q1. Why did you separate Vercel (Frontend) and Render (Backend) instead of hosting everything on one free server?**
> **A:** Vercel serves static React PWA builds from a global Edge CDN with **zero cold starts**, so the site loads instantly. However, Vercel serverless functions cannot keep persistent **Socket.IO WebSocket** connections open for live match scoring. Hosting the Express + Socket.IO engine on Render's free web service gives persistent WebSockets while keeping total cost **$0.00/month**.

**Q2. How does your React app communicate with the backend & database?**
> **A:** Auth actions (Google OAuth, Sign Up, Sign In, Email OTP, Password Reset) go directly to **Supabase Auth** using `@supabase/supabase-js` with PKCE. Data sync calls in `utils/db.ts` use an `authFetch()` wrapper that attaches the user's Supabase JWT (`Authorization: Bearer <token>`) to Express REST endpoints (`/api/*`), and `utils/socket.ts` broadcasts live ball events over WebSockets.

**Q3. How do you manage state when scoring rapidly, and how does Undo work?**
> **A:** Before modifying `match` state on any ball or player selection, `saveStateForUndo()` pushes a deep JSON clone onto `undoStack`. Clicking Undo pops the last snapshot cleanly — guaranteeing bowler overs, batsman runs, extras, wickets, and strike rotation stay 100% consistent without manual reverse math bugs.

---

### Section B: Authentication & Security
**Q4. How are passwords stored and protected in your application?**
> **A:** On the client (`utils/authSecurity.ts`), passwords must pass complexity rules (8+ chars, upper/lowercase, number, special char, and block common weak passwords). They are sent over **HTTPS/TLS** to Supabase Auth, which hashes them server-side using **bcrypt**. Additionally, our backend (`backend/security.ts`) implements salted **`scrypt` hashing (`N=16384`)** with a random 16-byte CSPRNG salt and **`crypto.timingSafeEqual`** to prevent rainbow-table and timing attacks.

**Q5. Why did you choose `scrypt` / `bcrypt` instead of `SHA-256` for passwords?**
> **A:** `SHA-256` is designed to be ultra-fast, so attackers with GPUs can brute-force billions of hashes per second. `bcrypt` and `scrypt` are deliberately slow and memory-hard (in `scrypt`'s case), making brute-force cracking prohibitively expensive. We *do* use `SHA-256` where speed is wanted — specifically for OAuth **PKCE `code_challenge`** (`S256`) and integrity digests.

**Q6. What is OAuth 2.0 PKCE and why did you configure it?**
> **A:** PKCE (*Proof Key for Code Exchange*) prevents authorization code interception attacks in browser apps. When a user clicks **Continue with Google**, the client creates a secret `code_verifier` and sends its SHA-256 hash (`code_challenge`) to Google/Supabase. When redirected back with `?code=...`, Supabase proves possession of the original `code_verifier` before issuing tokens.

**Q7. How does cross-browser authentication work if a user blocks `localStorage` (e.g. Safari Private Mode)?**
> **A:** In `utils/supabase.ts`, I built a 3-tier `crossBrowserStorage` adapter: it tries `localStorage` first, falls back to `sessionStorage` if blocked, and falls back to an in-memory `Map` if both throw errors. I also added a `storage` event listener on `AUTH_STORAGE_KEY` in `App.tsx` to sync logouts across open browser tabs, plus a `scope: 'global'` sign-out button to revoke sessions across all devices.

**Q8. What is IDOR and how did you prevent it in your backend?**
> **A:** IDOR (*Insecure Direct Object Reference*) happens if User A changes `?userId=<User_B_ID>` in an API request and reads/deletes User B's data. Our `requireAuth` middleware in `backend/server.ts` verifies the Bearer JWT via `supabase.auth.getUser(token)`, checks if `req.query.userId` or `req.body.userId` differs from the token's `user.id` (returning `403 Forbidden`), and forces all DB queries to use the verified `req.authUserId`.

---

### Section C: Quality Assurance & Software Testing (Associate QA Focus!)
**Q9. Difference between Verification and Validation in your project?**
> **A:**
> - **Verification ("Are we building the product right?"):** Static checks like `tsc --noEmit`, ESLint/build checks, code reviews, inspecting Kubernetes YAML schemas, and verifying `.gitignore` exclusions (`tests/04-usability-regression-static.test.ts`).
> - **Validation ("Are we building the right product?"):** Running live functional tests (`TC-FUNC-001` All-Out at 3 wickets for 4 players), E2E Google OAuth PKCE redirects, and load tests (`tests/01`, `02`, `03`) to confirm the app meets user & cricket requirements.

**Q10. Difference between Severity and Priority? Give real examples from ARcricinfo.**
> **A:**
> - **Severity** is the technical impact on the system; **Priority** is the business urgency to fix it.
> - *High Severity / High Priority (`S1 / P0`):* `BUG-006` (4-player team deadlock on 3rd wicket) — blocked finishing matches completely.
> - *Medium Severity / High Priority (`S3 / P1`):* `BUG-001` ("Recommended" badge overlapping Google sign-in button text) — didn't crash the app, but hurt first-impression trust on the login screen.

**Q11. What Test Design Techniques did you use? Give concrete examples.**
> **A:**
> 1. **Boundary Value Analysis (BVA):** Tested All-Out boundary at $N-1$ wickets (`2` players → `1` wkt; `4` players → `3` wkts; `11` players → `10` wkts); Password length at `7` (fail) vs `8` (pass); Badge thresholds at `49` vs `50` runs; Rate limiter at request `#30` (allow) vs `#31` (`429`).
> 2. **Equivalence Partitioning (EP):** Split inputs into valid vs invalid partitions (weak common passwords vs strong complex passwords; legal deliveries vs non-counting extras `WD`/`NB`).
> 3. **State Transition Testing:** Verified match lifecycle `SETUP → TOSS → LIVE (Inn 1) → LIVE (Inn 2) → TIED (Super Over 3/4) → COMPLETED`.
> 4. **Error Guessing / Negative Testing:** Forged JWTs (`Bearer forged.invalid.jwt`), unauthenticated WebSocket `push_score_update`, XSS `<script>` in names, blocked `localStorage`.

**Q12. What is the difference between Regression Testing and Retesting?**
> **A:**
> - **Retesting** checks that a specific failed bug fix now works (e.g., testing Red theme fielder hover after fixing `BUG-005`).
> - **Regression Testing** ensures that new changes did *not* break existing working features elsewhere (e.g., running all `23` tests in `npm test` via CI/CD after updating auth or UI themes).

**Q13. What Non-Functional tests did you execute on ARcricinfo?**
> **A:**
> 1. **Performance:** Measured sequential `/health` latency (`p50 = 1.57ms`, `p95 = 3.77ms` vs `< 200ms` SLA).
> 2. **Load / Concurrency:** Fired `50` parallel burst HTTP requests (`100%` `200 OK` in `55.45ms`).
> 3. **Stress / Security Rate-Limit:** Sent `35` rapid auth checks to confirm HTTP `429` + `Retry-After: 900s` kicks in cleanly after `30` requests.
> 4. **Security & Usability:** JWT/CORS/CSP/scrypt checks + 5-Theme contrast & mobile/tablet/desktop viewport checks.

**Q14. What is an RTM and why do QA teams maintain it?**
> **A:** A *Requirements Traceability Matrix* (`qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md`) maps every Requirement (`REQ-*`) to its Test Cases (`TC-*`) and Automated Tests. It proves **100% test coverage** (no missed requirements), helps analyze impact when code changes, and speeds up regression selection.

---

### Section D: Docker, Kubernetes & Scaling to Large Scale
**Q15. Why use multi-stage Docker builds instead of a single `FROM node` image?**
> **A:** A single Node build image includes TypeScript compilers, Vite, `devDependencies`, and source files (~500MB+), increasing attack surface and startup time. Our multi-stage frontend `Dockerfile` compiles inside `node:20-alpine` and copies **only** the compiled `dist/` static files into `nginx:1.27-alpine`, shrinking the image dramatically and improving security.

**Q16. Explain the Kubernetes objects you created in `k8s/`.**
> **A:**
> - `Namespace` (`00-namespace.yaml`): Isolates ARcricinfo cluster resources.
> - `ConfigMap` & `Secret` (`01-configmap.yaml`, `secret-backend.yaml.template`): Separates config from sensitive Supabase credentials.
> - `Deployment` (`02`, `04`): Maintains `2` replicas with zero-downtime `RollingUpdate` and HTTP `/health` liveness & readiness probes.
> - `Service` (`ClusterIP`) & `Ingress` (`03`, `05`, `06`): Keeps pods internal while Nginx Ingress routes `/api` and `/socket.io` (with WebSocket `Upgrade` headers) to backend and `/` to frontend over TLS.
> - `HPA` (`07-hpa.yaml`): Auto-scales frontend `2→5` pods (CPU `>70%`) and backend `2→6` pods (CPU `>60%` or Memory `>70%`).
> - `PDB` (`08-pdb.yaml`): Keeps `minAvailable: 1` pod online during cluster maintenance.
> - `NetworkPolicy` (`09-network-policy.yaml`): Implements Zero-Trust `default-deny-all`, explicitly permitting only Ingress → Frontend/Backend and Backend → HTTPS (`443`) + DNS (`53`).

**Q17. If ARcricinfo grows from 100 users to 50,000 concurrent users, what changes would you make next?**
> **A:** *(Listed in our `ADV-001`–`ADV-003` scaling advisories!)*
> 1. **Socket.IO Redis Adapter (`@socket.io/redis-adapter`):** Needed once backend HPA scales past 1 pod so spectators on Pod 1 receive updates emitted by scorers on Pod 2.
> 2. **Distributed Rate Limiter (Redis):** Share request counts across all backend pods instead of per-pod memory maps.
> 3. **Frontend Code-Splitting & Playwright E2E:** Split heavy libraries (`recharts`, `jspdf`) via Rollup `manualChunks` and run automated Playwright cross-browser tests in CI/CD.

---

## 📂 6. Quick Project File Map (For Screen-Share Walkthroughs)

- **Core App & Scoring Engine:** [`App.tsx`](./App.tsx), [`types.ts`](./types.ts), [`utils/cricketLogic.ts`](./utils/cricketLogic.ts)
- **Live Scorer, Setup & Dashboards:** [`components/LiveScorer.tsx`](./components/LiveScorer.tsx), [`components/MatchSetup.tsx`](./components/MatchSetup.tsx), [`components/MatchDashboard.tsx`](./components/MatchDashboard.tsx), [`components/MatchAnalytics.tsx`](./components/MatchAnalytics.tsx)
- **Tournaments & Stats:** [`utils/tournamentLogic.ts`](./utils/tournamentLogic.ts), [`utils/playerStats.ts`](./utils/playerStats.ts), [`components/TournamentView.tsx`](./components/TournamentView.tsx)
- **Auth & Security:** [`components/AuthScreen.tsx`](./components/AuthScreen.tsx), [`utils/supabase.ts`](./utils/supabase.ts), [`utils/authSecurity.ts`](./utils/authSecurity.ts), [`utils/db.ts`](./utils/db.ts), [`backend/security.ts`](./backend/security.ts), [`backend/server.ts`](./backend/server.ts)
- **5-Theme System:** [`index.html`](./index.html)
- **QA & Testing Showcase:** [`qa/01-TEST_PLAN.md`](./qa/01-TEST_PLAN.md) (`.csv`), [`qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md`](./qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md), [`qa/03-TEST_CASES.md`](./qa/03-TEST_CASES.md) (`.csv`), [`qa/04-BUG_TRACKING_LOG.md`](./qa/04-BUG_TRACKING_LOG.md), [`qa/05-QA_EXECUTION_REPORT.md`](./qa/05-QA_EXECUTION_REPORT.md), [`tests/`](./tests)
- **Docker, K8s & Free Deploy:** [`Dockerfile`](./Dockerfile), [`backend/Dockerfile`](./backend/Dockerfile), [`docker-compose.yml`](./docker-compose.yml), [`nginx.conf`](./nginx.conf), [`k8s/`](./k8s), [`DEPLOY_FREE.md`](./DEPLOY_FREE.md), [`.github/workflows/ci-cd.yml`](./.github/workflows/ci-cd.yml)
