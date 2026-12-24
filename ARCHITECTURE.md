# Architecture — Krikbuzz Live

## 1. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (Vercel — React 19 + Vite + Tailwind v4)"]
        UI["Pages: Home, Login, Matches, MatchCentre, MatchChat, News, Profile, Settings"]
        Router["React Router v7 + ScribbleTransition (GSAP)"]
        SocketHook["useMatchSocket.js (WS client + reconnect replay)"]
        ApiClient["api/client.js (REST + JWT Bearer)"]
        UI --> Router
        UI --> SocketHook
        UI --> ApiClient
    end

    subgraph Server["Backend (Render — Node.js ESM + Express + ws)"]
        Express["Express API (/api/auth, /api/matches, /api/news, /api/health)"]
        WSHub["WebSocket Hub (/ws — replay + live buffer + viewer presence)"]
        Sim["Match Simulator (3s tick -> cricket.js -> scoring.js)"]
        PredSvc["Prediction Settler (10 / 3 / 0 pts)"]
        ModSvc["Chat Moderation & Rate Limiter (5 msgs / 10s)"]
        AISvc["Gemini AI Service (+ deterministic local fallback)"]
        OtpSvc["OTP Service + Brevo Transactional Email"]

        Express --> PredSvc
        Express --> ModSvc
        Express --> AISvc
        Express --> OtpSvc
        Sim -->|publishBall / publishChatClear| WSHub
        Sim -->|Settle 6th legal ball| PredSvc
        Sim -->|Boundaries & wickets| AISvc
        Express -->|publishChat| WSHub
    end

    subgraph Data["Persistence & External APIs"]
        Mongo[("MongoDB Atlas (Mongoose)")]
        Gemini["Google Gemini API"]
        Brevo["Brevo SMTP/HTTP API"]
        GNews["GNews API"]
    end

    ApiClient -->|HTTPS REST| Express
    SocketHook <-->|WSS /ws| WSHub
    Express --> Mongo
    WSHub --> Mongo
    Sim --> Mongo
    AISvc --> Gemini
    OtpSvc --> Brevo
    Express --> GNews
```

---

## 2. Data Model (MongoDB / Mongoose)

### `User` (`users`)
- `_id`: ObjectId
- `name`: String (required, trimmed, max 60)
- `email`: String (required, unique, lowercase)
- `passwordHash`: String (optional for OTP-only accounts, bcrypt)
- `role`: `'fan' | 'admin'` (assigned strictly on the server; `admin` only when email matches `ADMIN_EMAIL`)
- `createdAt`, `updatedAt`: Date

### `OtpCode` (`otpcodes`)
- `email`: String (required, lowercase, indexed)
- `codeHash`: String (bcrypt hash of 6-digit OTP)
- `expiresAt`: Date (TTL index for automatic cleanup)
- `attempts`: Number (tracks failed verifications)

### `Match` (`matches`)
- `id`: String (unique slug, e.g. `'demo'`)
- `teams`: `[String, String]` (e.g. `['Harbour Hawks', 'Red Fort Riders']`)
- `status`: `'scheduled' | 'live' | 'completed'`
- `loop`: Number (current match cycle counter)
- `currentInnings`: `1 | 2`
- `battingIndex`: `0 | 1`

### `Ball` (`balls`)
- `matchId`: String (indexed)
- `seq`: Number (monotonic per match; unique compound index `{ matchId: 1, seq: 1 }`)
- `loop`: Number
- `innings`: `1 | 2`
- `over`: Number
- `ball`: Number (legal delivery index `1..6`)
- `batter`, `bowler`: String
- `runs`: Number
- `extra`: `'wide' | 'noball' | null`
- `wicket`: String | null
- `commentary`: String (rule-based description, asynchronously enriched by Gemini on wickets/boundaries)

### `Prediction` (`predictions`)
- `matchId`, `userId`, `userName`: String
- `loop`: Number
- `innings`: `1 | 2`
- `over`: Number
- `bucket`: `'0-5' | '6-10' | '11+'`
- `points`: Number | null (`10` exact, `3` adjacent, `0` miss, `null` pending)
- Unique index on `{ matchId: 1, userId: 1, loop: 1, innings: 1, over: 1 }` prevents double predictions for the same over.

### `ChatMessage` (`chatmessages`)
- `matchId`: String (indexed)
- `loop`: Number (scopes messages to the active match session)
- `userId`, `userName`: String
- `userRole`: `'fan' | 'admin'`
- `text`: String (max 400 chars)
- Compound index `{ matchId: 1, loop: 1, createdAt: -1 }`.

### `NewsCache` (`newscaches`)
- `key`: String (unique cache key)
- `articles`: Array of normalized headline objects
- `fetchedAt`: Date (6-hour cache window to respect GNews daily quota)

---

## 3. Core Flows

1. **WebSocket Replay + Live Buffering (`server/src/ws/hub.js`)**  
   Clients connect to `/ws?matchId=demo&since=<seq>&presence=1`. While `replay()` queries MongoDB for missed balls, `client.replaying = true` and any concurrent live deliveries from `publishBall()` are pushed into `client.buffer`. Once replay finishes, buffered balls with `seq > lastReplayedSeq` are flushed in order before switching to direct live streaming — guaranteeing zero dropped or duplicated balls.
2. **Match Session Loop & Chat Reset (`server/src/services/simulator.js`)**  
   Every 3 seconds `bowlNext()` advances the pure `cricket.js` state machine. When the 6th legal ball of an over completes, `settleOverPredictions()` scores all predictions for that over. When Innings 2 finishes (`result.cursor.loop > saved.loop`), the simulator clears `ChatMessage` for the finished loop, broadcasts `chat_clear`, and prunes `Ball` documents older than 4 loops.
3. **Authentication & Role Security (`server/src/routes/auth.js`)**  
   Supports Password Login, OTP Login, Password Reset, and OTP-verified Signup (requiring password creation and returning `409` on duplicate emails). Client-supplied roles are ignored; JWTs are signed with `JWT_SECRET`.

---

## 4. Key Trade-Offs

| Decision | Trade-Off | Rationale |
| --- | --- | --- |
| **WebSockets (`ws`) with `?since=` replay + buffer vs. HTTP polling** | Slightly more stateful connection handling in `hub.js` | Delivers balls to 50+ concurrent clients in `< 10 ms` (verified at `2.86 ms` max) with zero missed events on reconnect. |
| **Loop-based `Ball` pruning (keep latest 4 loops)** | Very old match ball-by-ball history beyond 4 loops is purged | Keeps MongoDB Atlas storage and Render RAM bounded indefinitely (~500 ball docs max instead of ~1.7M over 2 months). |
| **Single-process simulator (`setInterval`/`setTimeout`) + `E11000` guard** | Assumes one primary backend writer | Simple deployment on a single Render instance; `E11000` catch + `hydrate()` prevents crashes if two processes temporarily overlap. |
| **Gemini AI with deterministic local fallback** | Fallback commentary is template-based rather than generative | Guarantees MatchBot and boundary commentary never fail with `400`/`429`/`500` even if Gemini quota is exhausted or unconfigured. |
| **In-memory rate limiter (`Map`) for chat** | Resets on server restart and does not share across multiple instances | Zero Redis dependency for `5 msgs / 10s` enforcement; matches single-instance Render architecture. |
| **Split hosting (Vercel static SPA + Render Node/WS)** | Requires `VITE_API_URL`, `VITE_WS_URL`, and `CLIENT_ORIGIN` CORS alignment | Vercel excels at global CDN static delivery, while Render supports persistent WebSocket connections and the 3s background loop. |
