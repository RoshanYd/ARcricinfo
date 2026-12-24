<div align="center">
  <img width="800" alt="ARcricinfo Logo" src="https://i.postimg.cc/fRdWdn9t/20251127-224320.png" />
  <h1>ARcricinfo</h1>
  <p><strong>Professional Cricket Management & Real-time Scoring Platform</strong></p>
</div>

## 📌 Features

ARcricinfo is a comprehensive tool designed for cricket enthusiasts, tournament organizers, and players who want an authentic, digital recording of their matches. 

### 🎨 5-Theme System
- **Theme Customization:** Seamlessly switch between 5 professionally tuned visual themes with persistent settings:
  1. ☀️ **Light (Default):** Clean, crisp modern white & slate navy aesthetic.
  2. 🔴 **Red Theme:** Passionate cricket crimson with ruby accents and high-contrast rose highlights.
  3. 🟢 **Green Theme:** Turf pitch stadium green with emerald cards and mint-white typography.
  4. ⚫ **Black Theme:** Midnight dark OLED obsidian styling with cricket gold accents.
  5. 🍦 **Creamy Theme:** Vintage Lord's & Test match warm ivory parchment with mahogany leather notes.
- **Flawless Contrast:** Every batsman card, bowling card, table, modal, and badge dynamically adapts for 100% legibility in all themes.

### 🔐 Security & Cross-Browser Authentication
- **Continue with Google (OAuth 2.0 + PKCE):** S256 PKCE authorization code flow via Supabase with automatic avatar/profile provisioning and clean URL cleanup.
- **Email & Password + Email OTP Auth:** Real Supabase Auth password sign-up/sign-in, email verification resend, passwordless Email OTP codes, and interactive `PASSWORD_RECOVERY` reset flows.
- **Strong Password Policy & Hashing:** Client-side real-time strength meter (8+ chars, upper/lowercase, number, special char, common-password rejection) paired with Supabase bcrypt hashing and backend salted `scrypt` (`N=16384`, constant-time `timingSafeEqual`) utilities.
- **Cross-Browser Resilience:** Custom storage adapter (`localStorage` -> `sessionStorage` -> in-memory fallback) for strict privacy browsers (Safari Private, Firefox Strict), cross-tab logout sync via `storage` events, and local vs. global ("all browsers & devices") sign-out.
- **Backend API & Socket Security:** Bearer JWT verification (`requireAuth`) preventing IDOR spoofing, authenticated Socket.IO broadcasts, CORS allowlisting, HTTP security headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`), and sliding-window rate limiting.

### 🏏 Match Scoring & Engine
- **Dynamic Squad Size & All-Out Rules:** Authentic cricket match rules adapting automatically to any squad size $N$ (from 2 to 25 players per side). A side is ruled **All Out** when $N - 1$ wickets fall (as standard cricket requires 2 batsmen on the field, so a single batsman cannot bat alone). No player selection modal is ever shown when all batsmen are out; the engine immediately transitions from Innings 1 to Innings 2 with target calculation, or concludes the match with victory margins in Innings 2.
- **Theme-Adaptive Modals & Hover States:** High-contrast hover and selection highlights across all 5 themes (Light, Red, Green, Black, Creamy) with zero color washout.
- **Advanced Match Setup:** Full configuration for total overs, squad sizes (up to 25 players), and custom team names.
- **Deep Scoring Logic:** Handles extras (wides, no-balls with run penalties), byes, leg-byes, and various dismissal types (Bowled, Caught, LBW, Run Out, Stumped, Hit Wicket, Obstructing Field, Retired Hurt).
- **Match Dashboards:** Live visualization of Run Rate (CRR/RRR), Projected Scores, Partnerships, and Fall of Wickets.
- **Super Over Support:** Automatic Super Over resolution engine for tied matches.
- **Match Scheduling:** Plan matches for later dates and start the toss when both teams have arrived!

### 🏆 Tournament Management
- **Host Tournaments:** Create comprehensive tournaments with custom names, dates, sponsorship banners, and custom team counts.
- **Bracket & Fixtures:** Automatically or manually schedule fixtures round-by-round.
- **Tournament Analytics:** Dedicated tournament leaderboards calculating "Most Runs", "Most Wickets", and "MVP" across all fixtures!

### 👥 Team Persistence & Rosters
- **Team Vault:** Build your teams once, save them to the database, and instantly load them into future matches or tournaments.
- **Custom Logos:** Add remote URL images as team badges to make the application feel truly personal.
- **Global Players Hub:** A centralized registry of all players that tracks their global rank, total runs, batting strike rate, bowling economy, and match history.

### 🌐 Social & Broadcaster Features
- **YouTube Livestream:** Attach a livestream URL directly into the Match Setup for real-time dynamic iframe embedding inside the live-score spectator view.

---

## 🚀 Getting Started

To run the platform locally, follow these steps:

### 1. Prerequisites
- Node.js (v18 or higher recommended)
- Firebase / Supabase (Optional, if using Auth/Realtime features)

### 2. Installation
Clone the repository and install dependencies:
```bash
npm install
```

### 3. Environment Variables
Ensure you have your `.env` configured for the database instances:
```bash
VITE_SUPABASE_URL="your-supabase-project-url"
VITE_SUPABASE_ANON_KEY="your-anon-key"
```

### 4. Running the Development Server
```bash
npm run dev
```

Visit `http://localhost:3001` to see ARcricinfo in action.

---

## 🧪 Software Testing & Quality Assurance (QA)

ARcricinfo includes an enterprise-grade STLC / QA suite built for large-scale reliability and interview showcase:

- **Master Test Plan (IEEE 829):** [`qa/01-TEST_PLAN.md`](./qa/01-TEST_PLAN.md) · [`qa/01-TEST_PLAN.csv`](./qa/01-TEST_PLAN.csv)
- **Requirements Traceability Matrix (RTM):** [`qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md`](./qa/02-REQUIREMENTS_TRACEABILITY_MATRIX.md)
- **Test Cases Repository (Functional, Regression, Security, Load, Usability, Cross-Browser):** [`qa/03-TEST_CASES.md`](./qa/03-TEST_CASES.md) · [`qa/03-TEST_CASES.csv`](./qa/03-TEST_CASES.csv)
- **Bug Tracking & RCA Defect Register:** [`qa/04-BUG_TRACKING_LOG.md`](./qa/04-BUG_TRACKING_LOG.md)
- **QA Execution Summary Report:** [`qa/05-QA_EXECUTION_REPORT.md`](./qa/05-QA_EXECUTION_REPORT.md)
- **Full-Stack & Associate QA Interview Prep Guide:** [`InterviewPrep.md`](./InterviewPrep.md)

### Run Automated QA Suites
```bash
npm test
```
Executes all **6 automated test suites (`tests/*.test.ts`)** covering:
- **Functional & BVA Cricket Rules:** $N-1$ All-Out squad logic, Strike Rate/Economy/NRR, Tournament Brackets, Career Badges.
- **Security & Integration:** Salted `scrypt` hashing, Password Policy, JWT `requireAuth` IDOR protection, Socket.IO auth guards, CORS & Security Headers, PKCE S256 & Cross-Browser fallback.
- **Non-Functional Load & Stress:** `/health` latency SLA (`<200ms` p95), `50` concurrent burst load, and `429` Brute-Force Rate Limiting.
- **Usability, Regression & Infra:** 5-Theme contrast rules, modal hover safety, `.gitignore`/`.dockerignore` secrets hygiene, and Docker/Kubernetes manifest verification.

---

## 🌐 100% Free Production Deployment

For complete, zero-cost production deployment instructions with WebSockets, PWA, and Database:
👉 **See [DEPLOY_FREE.md](./DEPLOY_FREE.md)** (Ready for 1-Click Deploy on Vercel & Render).

---

## 🛠️ Built With
- **Frontend Framework:** React 18 + Vite
- **Styling:** Tailwind CSS (Modern Glassmorphic styling)
- **Icons:** Lucide-React
- **Database & Auth:** Supabase
- **State Management:** React Hooks
- **Language:** TypeScript

<div align="center">
  <p>Built for the love of the game.</p>
</div>
