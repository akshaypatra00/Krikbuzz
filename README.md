<<<<<<< HEAD
# Krikbuzz Live

A mobile-friendly web app that follows a cricket match bowled by our own server. Fans sign in, watch the score, predict the over, chat, and ask questions about the match.

## What is running

The API is an Express server. On startup it seeds the `demo` match and bowls a ball every 3 seconds. Each ball is saved in MongoDB, then pushed to every browser connected at `/ws`.

- `GET /api/health` returns `{ "status": "ok" }`.
- `POST /api/auth/signup` and `POST /api/auth/login` take `{ email, password, name }` and return `{ token, user }`. The server assigns `role`. A role sent by the client is ignored. Only `ADMIN_EMAIL` becomes `admin`.
- `POST /api/auth/otp/request` emails a 6-digit code through Brevo. `POST /api/auth/otp/verify` returns `{ token, user }`.
- `GET /api/matches` and `GET /api/matches/:id` include the live score. Wides and no-balls add runs and do not count as legal balls.
- `GET /api/matches/:id/balls?since=<seq>` returns `{ balls: [...] }` after that seq.
- `POST /api/matches/:id/simulate` is admin only. A fan receives 403.
- `/ws?matchId=<id>&since=<seq>` replays missed balls, then continues live.

`MONGODB_URI=memory` uses a temporary database that disappears when the API stops. For a database that keeps accounts and balls, run MongoDB and set `MONGODB_URI=mongodb://127.0.0.1:27017/krikbuzz`, or paste an Atlas connection string.

Brevo needs `BREVO_API_KEY` and `BREVO_SENDER_EMAIL`. The sender address must already be verified in Brevo, or the send will fail.

## Run it

```bash
cd krikbuzz-live
copy .env.example .env
npm install
npm install --prefix server
npm install --prefix client
npm run dev
```

Open http://localhost:5173. Create an account. To make yourself an admin, set `ADMIN_EMAIL` in `.env` to that address **before** you sign up.

`MONGODB_URI=memory` uses a temporary database that disappears when the API stops. Put an Atlas connection string in `.env` when you want data to last.

## Test

```bash
npm test
```

## Still to build

3. Predictions, leaderboard, and chat.
4. AI commentary, Ask the match, and polish.
=======
# Krikbuzz Live — Full Project & Engineering Presentation

> **A real-time, ball-by-ball cricket companion platform** featuring a scroll-animated landing experience, live WebSocket match centre, over-by-over predictions with a live leaderboard, moderated fan chat, AI match assistant, cricket news desk, and multi-mode OTP authentication.

---

## 1. Executive Overview

**Krikbuzz Live** (`krikbuzz-live`) is a full-stack monorepo web application designed for live cricket engagement. Instead of static score refreshes, every delivery is simulated and broadcast over WebSockets every 3 seconds, allowing fans to:

- **Watch ball-by-ball updates** in real time with AI-generated highlight commentary and conditional Lottie boundary/wicket animations (`4`, `6`, `OUT`).
- **Predict over outcomes** (`0-5`, `6-10`, `11+` runs) before the over locks, earning points on a live leaderboard (`10 pts` exact bucket, `3 pts` adjacent bucket).
- **Chat live with other fans** in a moderated, emoji-enabled room that automatically clears when a full 2-innings match session completes and a new match loop begins.
- **Ask MatchBot (AI)** questions about live match stats, batters, and bowlers, backed by Gemini with a deterministic local fallback.
- **Browse Cricket News** in an editorial multi-column layout without horizontal overflow.
- **Manage accounts & preferences** with email OTP signup/login, password login, password reset, email updates, and a custom 3D WebGL dark/light theme rocker switch.

---

## 2. Tech Stack & Libraries

### Root Workspace (`package.json`)
- **Monorepo runner**: `concurrently` `^9.1.2` (`npm run dev` runs both `server` and `client` concurrently)

### Frontend (`client/package.json`)
| Library / Tool | Version | Purpose |
| --- | --- | --- |
| **React** & **React DOM** | `^19.0.0` | UI rendering & hooks |
| **Vite** + `@vitejs/plugin-react` | `^6.0.6` / `^4.3.4` | Fast dev server, HMR, `/api` & `/ws` proxy, production bundling |
| **Tailwind CSS** + `@tailwindcss/vite` | `^4.0.0` | Utility-first styling with CSS custom property theme tokens (`#FFF4DE`, `#000000`, `#FB542B`) |
| **React Router DOM** | `^7.1.1` | Client-side routing, protected routes (`RequireAuth`), and 404 fallback |
| **Motion** (`motion/react`) | `^15.0.3` | Smooth UI transitions and `OtpInput` micro-animations |
| **Lottie Web** (`lottie-web`) | `^5.13.0` | Vector JSON animations for loading states and `4` / `6` / `OUT` match events |
| **Lucide React** | `^1.95.0` | Crisp UI icons across auth cards, nav, and controls |

### Backend (`server/package.json`)
| Library / Tool | Version | Purpose |
| --- | --- | --- |
| **Node.js (ESM)** | ES Modules (`"type": "module"`) | Server runtime with `node --watch` for dev |
| **Express** | `^4.21.2` | REST API routing, JSON parsing (`32kb` limit), error handling |
| **WebSocket (`ws`)** | `^8.23.4` | Persistent bi-directional match stream (`/ws`), replay, and viewer presence |
| **Mongoose** | `^8.9.3` | MongoDB ODM schemas, indexes, and aggregations |
| **MongoDB Memory Server** | `^10.1.4` | Optional in-memory MongoDB support (`mongoUri === 'memory'`) |
| **JSON Web Token (`jsonwebtoken`)** | `^9.0.2` | Stateless JWT authentication |
| **Bcrypt (`bcryptjs`)** | `^2.4.3` | Password hashing and OTP verification |
| **CORS** & **dotenv** | `^2.8.5` / `^16.4.7` | Cross-origin configuration and environment management |
| **Jest** & **Supertest** | `^29.7.0` / `^7.0.0` | Server unit and HTTP integration testing |

---

## 3. System Architecture

```mermaid
flowchart LR
    User["User Browser (React 19 + Vite)"] -->|REST /api/*| Express["Express API Server (:4000)"]
    User <-->|WebSocket /ws| WSHub["WS Hub (ws)"]
    Express --> Mongo["MongoDB (Mongoose)"]
    Sim["Match Simulator (3s tick)"] -->|Save Ball & Update Loop| Mongo
    Sim -->|publishBall / publishChatClear| WSHub
    Sim -->|Highlight Commentary| Gemini["Gemini API (+ Local Fallback)"]
    Express -->|OTP Emails| Brevo["Brevo Email Service"]
    Express -->|Headlines| News["News Cache & Feed"]
```

---

## 4. File-by-File Breakdown

### Backend (`server/src/`)
| File | Responsibility |
| --- | --- |
| `server.js` | Boots HTTP server, connects MongoDB, seeds demo match, attaches WebSocket hub, starts 3s simulator |
| `app.js` | Configures Express (`cors`, `express.json`), mounts `/api/health`, `/api/auth`, `/api/matches`, `/api/news`, and global 404/500 handlers |
| `config.js` & `db.js` | Loads environment configuration and manages Mongoose connection/disconnection |
| `models/Match.js` | Match schema (`id`, `teams`, `status`, `loop`, `currentInnings`, `battingIndex`) + `DEMO_MATCH` config |
| `models/Ball.js` | Delivery-by-delivery schema (`matchId`, `seq`, `loop`, `innings`, `over`, `ball`, `runs`, `extra`, `wicket`, `commentary`) |
| `models/User.js` | User account schema (`name`, `email`, `passwordHash`, `role`) |
| `models/OtpCode.js` | Expiring OTP code records for signup verification, OTP login, and password resets |
| `models/Prediction.js` | User over predictions (`loop`, `innings`, `over`, `bucket`, `points`) |
| `models/ChatMessage.js` | Live chat messages scoped by `matchId` and `loop` (match session) |
| `models/NewsCache.js` | Cached cricket news articles to avoid redundant external fetches |
| `routes/auth.js` | Signup, password login, OTP request/verify, password reset, `/me` profile, and email change |
| `routes/matches.js` | Match listing, ball feed (`?since=`), predictions, leaderboard aggregation, loop-scoped chat, and MatchBot AI Q&A |
| `routes/news.js` | News feed endpoint with cache refresh |
| `services/cricket.js` | Pure cricket state machine (`deliver`, `resumeCursor`, `rollOutcome`, strike rotation, over completion, innings/loop transitions) |
| `services/simulator.js` | Runs `bowlNext()` every `3000ms`, settles predictions on the 6th legal ball, clears chat when `result.cursor.loop > saved.loop`, and enriches highlights |
| `services/predictions.js` | Scores settled predictions (`10` exact, `3` adjacent, `0` miss) |
| `services/scoring.js` | Computes live runs, wickets, overs, run rate, and innings totals |
| `services/gemini.js` | Generates ball commentary and MatchBot answers via Gemini, with deterministic local fallback if API quota/key fails |
| `services/moderation.js` | Filters chat messages using AI moderation with safe fallback |
| `services/otp.js` & `services/brevo.js` | Generates/validates OTPs and dispatches emails via Brevo |
| `ws/hub.js` | Manages WebSocket clients, `?since=` ball replay, live buffering, presence viewer count, `publishChat`, and `publishChatClear` |
| `middleware/*` | `asyncHandler.js`, `auth.js` (`requireAuth`), `rateLimit.js`, `requireAdmin.js` |

### Frontend (`client/src/`)
| File | Responsibility |
| --- | --- |
| `App.jsx` | Top-level router, `ErrorBoundary`, `RequireAuth` guard, `RouteTransitionOverlay` (`CricketLoader`), and `PageNotFound` (`*`) |
| `index.css` | Tailwind v4 theme variables (`--kb-pitch`, `--kb-cream`, `--kb-lime`, etc.) for Light (`#FFF4DE` / `#000000` / `#FB542B`) and Dark modes |
| `context/AuthContext.jsx` | Persists JWT & user session in browser storage, exposes login/signup/logout/update helpers |
| `context/ThemeContext.jsx` | Manages `light` / `dark` theme state and syncs `data-theme` on `<html>` |
| `api/client.js` | Fetch wrapper injecting `Authorization: Bearer <token>` and parsing structured JSON errors |
| `hooks/useMatchSocket.js` | Connects to `/ws`, hydrates initial balls & chat, handles `ball`, `viewers`, `chat`, `chat_clear`, `commentary`, and auto-reconnects |
| `hooks/useScrollVideo.js` | Maps scroll progress (`0..1`) smoothly to video playback/frame scrubbing |
| `pages/Home.jsx` & `landing.css` | Landing page with scroll-scrubbed cricket ball hero, custom bat cursor, `StepStack`, `ProcessStepper`, and looping footer video |
| `pages/Login.jsx` | Split auth screen with Password Login, OTP Login, OTP-verified Signup (with password creation), and Password Reset |
| `pages/Matches.jsx` | Live match overview card with real-time score, over balls, AI commentary, and viewer count |
| `pages/MatchCentre.jsx` | Full match dashboard: `Scoreboard`, conditional `4`/`6`/`OUT` Lottie celebration, `BallFeed`, `Predictions`, `Leaderboard`, and `MatchAiBot` |
| `pages/MatchChat.jsx` | Live fan chat room with emoji bar, rate-limited input, and toggleable `MatchAiBot` |
| `pages/News.jsx` | Responsive editorial news grid with featured story, compact list, and live match sidebar card |
| `pages/Profile.jsx` | User stats (points, overs predicted, chat messages), prediction history, rank, and Change Email flow |
| `pages/Settings.jsx` | 3D WebGL `GlowRocker` dark/light mode switch paired side-by-side with the **The match is live** quick-launch card |
| `components/ui/*` | Reusable UI primitives: `CleanSignInCard.jsx`, `OtpInput.jsx`, `GlowRocker.jsx`, `StepStack.jsx`, `ProcessStepper.jsx`, `PageNotFound.jsx` |
| `components/CricketArt.jsx` | Lottie player + SVG `<filter id="kb-lottie-palette">` that dynamically recolors Lottie animations to the brand palette |
| `components/AppShell.jsx` | Responsive top navigation bar, mobile drawer menu, and floating `ViewerBadge` |

---

## 5. Complex Logic & How We Solved It

### A. Seamless WebSocket Replay + Live Buffering (`ws/hub.js`)
**Problem**: When a user opens the Match Centre mid-match, they need missed balls since `seq` *and* must not drop or duplicate live balls arriving while the DB replay query is still running.
**Solution**: Each WebSocket client starts with `replaying = !liveOnly` and an in-memory `buffer = []`. While `replay()` streams historical balls from MongoDB, any incoming `publishBall()` pushes to `client.buffer`. Once replay finishes, `hub.js` flushes buffered balls with `seq > lastReplayedSeq` and flips `replaying = false`.

### B. Continuous Match Loops & Automatic Chat Clearing (`cricket.js`, `simulator.js`, `ChatMessage.js`)
**Problem**: The demo match runs continuously in loops (Innings 1 -> Innings 2 -> next `loop`), and chat messages from an older match were appearing when a new match started.
**Solution**:
1. Added `loop` to `ChatMessage` and indexed `{ matchId, loop, createdAt }`.
2. Scoped `GET /api/matches/:id/chat` and `POST /api/matches/:id/chat` to `match.loop || 1`.
3. In `simulator.js`, when `result.cursor.loop > saved.loop` (end of 2nd innings), the server deletes previous-loop chat messages and broadcasts `{ type: 'chat_clear', matchId, loop }` over WebSockets.
4. `useMatchSocket.js` clears `chatMessages` on both `chat_clear` and any `ball` whose `score.loop` advances.

### C. Scroll-Driven Landing & Custom 3D WebGL Rocker (`Home.jsx`, `GlowRocker.jsx`)
**Problem**: Standard CSS/video tags stutter when scrubbed backwards on scroll, and standard toggle pills felt flat in Settings.
**Solution**:
- `useScrollVideo.js` + `StepStack.jsx` + `ProcessStepper.jsx` drive frame-accurate scroll progress (`--p`) using `requestAnimationFrame` and spring physics.
- `GlowRocker.jsx` renders a raymarched 3D rocker switch in WebGL (with a full Canvas 2D fallback) that responds to `Space`/`Enter`, pointer orbit, and theme state (`#FFF4DE` light vs `#0B0B0B` dark with `#FB542B` orange glow).

### D. Dynamic Brand Recoloring of Lottie Animations (`CricketArt.jsx`)
**Problem**: External Lottie JSON files (`loading.json`, `four.json`, `six.json`, `out.json`) had mismatched baked-in colors.
**Solution**: Rather than brittle manual JSON edits, `CricketArt.jsx` applies an SVG `<feColorMatrix>` filter (`#kb-lottie-palette`) to map Lottie fills cleanly into the `#FB542B` orange / `#000000` black / `#FFF4DE` cream palette.

### E. Resilient AI & OTP Flows (`gemini.js`, `auth.js`)
**Problem**: External AI API calls can fail or hit quota (`400`/`429`), and signup/reset flows need strict validation without ambiguous `500` errors.
**Solution**:
- `askMatchBot` and `generateBallCommentary` catch Gemini errors and return structured, data-grounded match summaries computed directly from live ball/score records.
- Auth routes return explicit `409` messages on duplicate email registration during OTP signup and enforce password creation during signup.

---

## 6. Verified API Endpoints & Integration Test Results


| Method & Path | Purpose | Status | Observed Result |
| --- | --- | --- | --- |
| `GET /api/health` | Health check | `200` | `{"status":"ok"}` |
| `POST /api/auth/signup` | Register user (`{email, password, name}`) | `201` | Returned `{ token, user }` (`role: "fan"`) |
| `POST /api/auth/login` | Authenticate (`{email, password}`) | `200` | Returned `{ token, user }` |
| `GET /api/matches` | List matches | `200` | Returned match feed (`demo` match active) |
| `GET /api/matches/:id/balls?since=<seq>` | Incremental ball feed | `200` | Tested `?since=12598`; returned `2` balls up to `seq: 12599` |
| `POST /api/matches/:id/predictions` | Submit over bucket (`0-5`, `6-10`, `11+`) | `201` | Created prediction (`loop: 51`, `innings: 1`, `over: 9`, `bucket: "6-10"`) |
| `GET /api/matches/:id/leaderboard` | Ranked prediction points | `200` | Returned ranked `leaderboard` (`rank`, `userId`, `userName`, `points`, `predictions`) |
| `POST /api/matches/:id/chat` | Post moderated chat message (`{text}`) | `201` | Created message (`type: "chat"`, `loop: 51`) |

>>>>>>> 67aab5a469f7f8db2c9b4ddd7c8cd11d0903142d
