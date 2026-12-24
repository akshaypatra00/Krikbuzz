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
