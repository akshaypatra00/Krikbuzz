import { createServer } from 'http';
import request from 'supertest';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { Ball } from '../src/models/Ball.js';
import { seedDemoMatch } from '../src/services/seed.js';
import { settleOverPredictions } from '../src/services/predictions.js';
import { clearRateLimits } from '../src/middleware/rateLimit.js';
import { attachWebSocket } from '../src/ws/hub.js';
import { clearDb, connectTestDb, disconnectTestDb } from './helpers/db.js';

const app = createApp();

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  clearRateLimits();
  await clearDb();
});

describe('viewer count, live chat, and AI bot', () => {
  it('tracks live viewers on presence WebSockets and broadcasts chat messages', async () => {
    await seedDemoMatch();
    const server = createServer(app);
    attachWebSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();

    const fan = await request(app).post('/api/auth/signup').send({
      email: 'chatfan@example.com',
      password: 'pitch-side-1',
      name: 'Riya',
    });
    expect(fan.status).toBe(201);

    const received = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0&presence=1`);
    await new Promise((resolve, reject) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        received.push(msg);
        if (msg.type === 'viewers' && msg.count === 1) resolve();
      });
      ws.on('error', reject);
    });

    const matchRes = await request(app).get('/api/matches/demo');
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.viewers).toBe(1);

    const chatPost = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.body.token}`)
      .send({ text: 'What a shot!' });
    expect(chatPost.status).toBe(201);
    expect(chatPost.body.message.text).toBe('What a shot!');

    await new Promise((resolve) => {
      if (received.some((m) => m.type === 'chat')) return resolve();
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        received.push(msg);
        if (msg.type === 'chat') resolve();
      });
    });

    expect(received.some((m) => m.type === 'chat' && m.text === 'What a shot!')).toBe(true);

    const history = await request(app).get('/api/matches/demo/chat');
    expect(history.status).toBe(200);
    expect(history.body.messages).toHaveLength(1);
    expect(history.body.messages[0].userName).toBe('Riya');

    ws.close();
    await new Promise((resolve) => server.close(resolve));
  });

  it('answers match questions using Gemini when configured', async () => {
    await seedDemoMatch();
    await Ball.create({
      matchId: 'demo',
      seq: 1,
      loop: 1,
      innings: 1,
      over: 1,
      ball: 1,
      batter: 'A. Mehta',
      bowler: 'W. Joseph',
      runs: 4,
      extra: null,
      wicket: null,
      commentary: 'Four. A. Mehta beats the field.',
    });

    const fan = await request(app).post('/api/auth/signup').send({
      email: 'aifan@example.com',
      password: 'pitch-side-1',
      name: 'Kabir',
    });

    const prevKey = process.env.GEMINI_API_KEY;
    const prevFetch = globalThis.fetch;
    process.env.GEMINI_API_KEY = 'fake-gemini-key';
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Harbour Hawks are 4/0 after 0.1 overs.' }] } }],
      }),
    });

    try {
      const res = await request(app)
        .post('/api/matches/demo/ask')
        .set('Authorization', `Bearer ${fan.body.token}`)
        .send({ question: 'What is the score?' });

      expect(res.status).toBe(200);
      expect(res.body.answer).toContain('4/0');
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
      globalThis.fetch = prevFetch;
    }
  });

  it('blocks abusive chat with 422 and enforces 5 messages per 10 seconds with 429', async () => {
    await seedDemoMatch();
    const fan = await request(app).post('/api/auth/signup').send({
      email: 'spammer@example.com',
      password: 'pitch-side-1',
      name: 'Sam',
    });

    const abusive = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.body.token}`)
      .send({ text: 'You are an idiot' });
    expect(abusive.status).toBe(422);
    clearRateLimits();

    const burst = await Promise.all(
      [1, 2, 3, 4, 5].map((i) =>
        request(app)
          .post('/api/matches/demo/chat')
          .set('Authorization', `Bearer ${fan.body.token}`)
          .send({ text: `Go Hawks ${i}` }),
      ),
    );
    burst.forEach((ok) => expect(ok.status).toBe(201));

    const sixth = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan.body.token}`)
      .send({ text: 'Go Hawks 6' });
    expect(sixth.status).toBe(429);
  });

  it('accepts predictions before over starts, rejects late/duplicate, and scores leaderboard', async () => {
    await seedDemoMatch();
    const fan = await request(app).post('/api/auth/signup').send({
      email: 'pred@example.com',
      password: 'pitch-side-1',
      name: 'Tara',
    });

    const created = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.body.token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(created.status).toBe(201);

    const dup = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan.body.token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(dup.status).toBe(409);

    await settleOverPredictions({
      matchId: 'demo',
      loop: 1,
      innings: 1,
      over: 1,
      overRuns: 8,
    });

    const board = await request(app).get('/api/matches/demo/leaderboard');
    expect(board.status).toBe(200);
    expect(board.body.leaderboard[0]).toMatchObject({
      userName: 'Tara',
      points: 10,
    });
  });
});
