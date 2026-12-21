# Bug Tracking & Defect Lifecycle Log — ARcricinfo

**Document ID:** `BUGLOG-ARCRIC-2026-v1.0` · **Maintained By:** Associate QA Engineer

---

## Defect Lifecycle Workflow
`NEW` → `TRIAGED (Severity/Priority Assigned)` → `IN_PROGRESS` → `FIXED (PR/Commit)` → `READY_FOR_RETEST` → `VERIFIED & CLOSED` *(or `REOPENED`)*

### Severity & Priority Matrix
- **S1 Critical / P0 Blocker:** App crash, auth bypass, data loss, or scoring deadlock stopping match completion.
- **S2 High / P1:** Major Cricket Rule violation, unreadable text in active theme, or broken primary workflow.
- **S3 Medium / P2:** Layout overlap, minor styling glitch, or recoverable edge-case UX friction.
- **S4 Low / P3:** Cosmetic suggestion or documentation typo.

---

## Defect Tracking Register

| Bug ID | Summary | Module | Severity | Priority | Status | Fixed In Commit |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `BUG-001` | "Recommended" badge overlapped "Continue with Google" button label on narrow mobile screens | `AuthScreen` | S3 Medium | P1 | **CLOSED (Verified)** | `baf0cfe` |
| `BUG-002` | Dark theme only toggle lacked user-selectable color themes; low contrast on secondary cards | `Themes / UI` | S3 Medium | P2 | **CLOSED (Verified)** | `baf0cfe` |
| `BUG-003` | Bowler name & stats invisible inside `MatchDashboard` card (`bg-blue-50` whitewash) under Red/Black/Green themes | `MatchDashboard` | S2 High | P0 | **CLOSED (Verified)** | `baf0cfe` |
| `BUG-004` | Captain crown button clipped/low contrast & Player #1 / Last Player focus border cut off in squad scroll list | `MatchSetup` | S3 Medium | P1 | **CLOSED (Verified)** | `baf0cfe` |
| `BUG-005` | "Who took the catch?" fielder list hovered to bright white background with white text in Red theme (invisible player name) | `LiveScorer` | S2 High | P0 | **CLOSED (Verified)** | `80aedf9` |
| `BUG-006` | Match stalled on "Select Striker" modal instead of declaring **All Out** when $N-1$ wickets fell in an $N$-player squad (e.g. `5/3` in 4-player match) | `Scoring Engine` | S1 Critical | P0 | **CLOSED (Verified)** | `80aedf9` |
| `BUG-007` | AuthScreen used client-side mock OTP & hardcoded shared password (`MOCK_MOBILE_PASSWORD_2025`), plus `user_profiles.mobile_no` SQL 400 error & unauthenticated REST endpoints | `Auth & Backend` | S1 Critical | P0 | **CLOSED (Verified)** | `3d6fe4e` |
| `BUG-008` | Hardcoded `http://localhost:4000` URL inside `PublicProfileView.tsx` broke public player links in production | `PublicProfileView` | S2 High | P1 | **CLOSED (Verified)** | `d7d5c0c` |

---

## Detailed Defect Reports (Root Cause Analysis & Retest Evidence)

### `BUG-006` — 4-Player Squad Does Not End Innings as All Out After 3 Wickets
- **Environment:** Web App (`localhost:3001` & Production), `Chrome 131 / Windows 11`, Red Theme.
- **Steps to Reproduce:**
  1. Start a match with **4 Players per Team** (`MatchSetup.tsx`).
  2. Dismiss 3 batsmen (`5/3` in `0.5` overs).
- **Expected Result:** With 4 players per side, 3 wickets down leaves only 1 non-striker with zero partners left; innings must immediately end as **All Out**, transitioning to Innings 2 or declaring the winner.
- **Actual Result:** App popped up `PlayerSelectModal` ("Select Striker") showing `3 (Out)` players and `1` non-striker already at the crease, deadlocking scoring.
- **Root Cause Analysis (RCA):** `App.tsx` hardcoded `wicketsLimit = isSuperOver ? 2 : 10` instead of deriving `maxWickets = Math.max(1, battingTeam.players.length - 1)`. Additionally, `PlayerSelectModal` rendered solely on `!match.currentStrikerId` without checking remaining available bench batsmen.
- **Resolution (`80aedf9`):** Computed dynamic `maxWickets = Math.max(1, squadSize - 1)`, guarded modal rendering, and added a reactive `useEffect` rule engine in `App.tsx` to immediately resolve All-Out innings and match victory margins.
- **Retest Status:** Verified via `TC-FUNC-001`, `TC-FUNC-002`, and `TC-REG-004` — **PASS**.

---

### `BUG-005` — Unreadable Fielder Name on Hover in "Who took the catch?" Modal (Red Theme)
- **Environment:** Red Theme (`theme-red`), Live Match Scoring Modal.
- **Steps to Reproduce:**
  1. Switch theme to **Red**.
  2. Click `OUT` → Select `Caught` → Click `Next`.
  3. Hover mouse or tap on a fielder row.
- **Expected Result:** Highlighted row has dark crimson accent background and crisp light text (`#FFF1F2`).
- **Actual Result:** Row background turned bright white (`hover:bg-blue-50` overridden improperly against theme text `#FFF1F2`), making the fielder name completely invisible.
- **Root Cause Analysis (RCA):** `LiveScorer.tsx` used static Tailwind `hover:bg-blue-50` without theme-scoped CSS rules in `index.html`, causing white/pink text on a light hover surface.
- **Resolution (`80aedf9`):** Updated `LiveScorer.tsx` modals and `PlayerSelectModal` (`App.tsx`) to use theme-aware `hover:border-accent hover:bg-accent/15` + added explicit hover overrides across all 5 themes in `index.html`.
- **Retest Status:** Verified via `TC-REG-001` & `TC-UI-002` — **PASS**.

---

### `BUG-007` — Weak Mock Mobile Auth, Unverified REST API Routes & Missing `mobile_no` Column
- **Environment:** `AuthScreen.tsx`, `backend/server.ts`, Supabase REST API.
- **Steps to Reproduce:**
  1. Inspect `AuthScreen.tsx` mobile login flow (`handleVerifyOTP`).
  2. Call `GET /api/matches?userId=<victim_uuid>` without an `Authorization` header.
  3. Query Supabase `user_profiles?select=mobile_no`.
- **Actual Result:** Mobile signup/login created users with a hardcoded shared password (`MOCK_MOBILE_PASSWORD_2025`); REST routes trusted arbitrary `userId` query/body parameters without JWT validation (IDOR risk); Supabase returned `400 column user_profiles.mobile_no does not exist`.
- **Root Cause Analysis (RCA):** Prototype shortcuts skipped Bearer JWT verification on Express routes, lacked a password strength policy/salted hashing utility, and wrote an unmigrated `mobile_no` column.
- **Resolution (`3d6fe4e`):** Replaced mock OTP with real Supabase Email/Password + Email OTP + `PASSWORD_RECOVERY` flows, added PKCE + `crossBrowserStorage` (`utils/supabase.ts`), built `backend/security.ts` (`requireAuth`, `scrypt`, rate limiting, CORS, security headers), wired `authFetch` (`utils/db.ts`), and removed unmigrated `mobile_no` writes from `/api/profile`.
- **Retest Status:** Verified via `TC-SEC-001` through `TC-SEC-005` — **PASS**.

---

### `BUG-003` — Bowler Name Invisible in Bowling Card Under Non-Light Themes
- **Environment:** Red / Green / Black Themes in `MatchDashboard.tsx`.
- **Root Cause Analysis (RCA):** Active bowler table row applied hardcoded `bg-blue-50` while theme overrides forced light text (`#FFF1F2` / `#ECFDF5`), causing invisible text contrast.
- **Resolution (`baf0cfe`):** Replaced `bg-blue-50` with dynamic `bg-accent/10` and added a high-contrast `BOWLING` pill badge.
- **Retest Status:** Verified via `TC-REG-002` — **PASS**.

---

## Scaling Advisories (Tracked for Enterprise Growth — `v2.0` Backlog)
| Advisory ID | Area | Description | Priority | Target Milestone |
| :--- | :--- | :--- | :---: | :--- |
| `ADV-001` | Distributed Rate Limit | Migrate in-memory rate-limiter (`backend/security.ts`) to Redis (`ioredis`) when scaling backend past 1 Kubernetes replica. | P2 | `v2.0` Scale-Out |
| `ADV-002` | Socket.IO Adapter | Attach `@socket.io/redis-adapter` so live rooms sync across multiple HPA backend pods (`2–6` replicas). | P2 | `v2.0` Scale-Out |
| `ADV-003` | Chunk Code-Splitting | Split `jspdf` / `recharts` via Rollup `manualChunks` to bring JS chunk size under `500 kB` warning limit. | P3 | `v1.2` Optimization |
