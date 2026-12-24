import { createServer } from 'http';
import request from 'supertest';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { Ball } from '../src/models/Ball.js';
import { deliver, freshCursor } from '../src/services/cricket.js';
import { scoreInnings } from '../src/services/scoring.js';
import { seedDemoMatch } from '../src/services/seed.js';
import { publishBall, attachWebSocket } from '../src/ws/hub.js';
import { clearDb, connectTestDb, disconnectTestDb } from './helpers/db.js';

const app = createApp();
const teams = ['Harbour Hawks', 'Red Fort Riders'];

function sampleBall(seq, extra = {}) {
  return {
    matchId: 'demo',
    seq,
    loop: 1,
    innings: 1,
    over: 1,
    ball: seq,
    batter: 'A. Mehta',
    bowler: 'W. Joseph',
    runs: 1,
    extra: null,
    wicket: null,
    commentary: `Ball ${seq}`,
    ...extra,
  };
}

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await clearDb();
});

describe('scoring', () => {
  it('counts wides and no-balls as runs but not legal deliveries', () => {
    let cursor = freshCursor(1, 1);
    const balls = [];
    for (const outcome of [
      { runs: 1, extra: 'wide', wicket: null },
      { runs: 4, extra: null, wicket: null },
      { runs: 1, extra: 'no-ball', wicket: null },
      { runs: 0, extra: null, wicket: 'bowled' },
    ]) {
      const result = deliver(cursor, outcome, teams);
      balls.push(result.ball);
      cursor = result.cursor;
    }

    expect(scoreInnings(balls)).toMatchObject({
      runs: 6,
      wickets: 1,
      overs: '0.2',
      runRate: 18,
      legalBalls: 2,
    });
    expect(cursor.wickets).toBe(1);
    expect(cursor.legalBalls).toBe(2);
  });

  it('closes the innings after 20 overs', () => {
    let cursor = freshCursor(1, 1);
    for (let i = 0; i < 120; i += 1) {
      cursor = deliver(cursor, { runs: 0, extra: null, wicket: null }, teams).cursor;
    }
    expect(cursor.innings).toBe(2);
    expect(cursor.legalBalls).toBe(0);
    expect(cursor.battingIndex).toBe(1);
  });
});

describe('live contract', () => {
  it('returns balls after since and hides simulate from a fan', async () => {
    await seedDemoMatch();
    await Ball.create(sampleBall(1, { runs: 4, commentary: 'Four' }));
    await Ball.create(sampleBall(2, { runs: 1, extra: 'wide', ball: 1 }));

    const balls = await request(app).get('/api/matches/demo/balls?since=1');
    expect(balls.status).toBe(200);
    expect(balls.body.balls.map((ball) => ball.seq)).toEqual([2]);
    expect(balls.body.balls[0].type).toBe('ball');
    expect(balls.body.balls[0].score).toMatchObject({ runs: 5, overs: '0.1' });

    const fan = await request(app).post('/api/auth/signup').send({
      email: 'fan@example.com',
      password: 'pitch-side-1',
      name: 'Asha',
    });
    const denied = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fan.body.token}`);
    expect(denied.status).toBe(403);

    const admin = await request(app).post('/api/auth/signup').send({
      email: 'admin@krikbuzz.test',
      password: 'pitch-side-1',
      name: 'Referee',
    });
    const allowed = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${admin.body.token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body).toEqual({ status: 'running', matchId: 'demo' });
  });

  it('replays missed balls in order and skips duplicates', async () => {
    await seedDemoMatch();
    await Ball.create(sampleBall(1));
    const server = createServer(app);
    attachWebSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();

    const received = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    await new Promise((resolve, reject) => {
      ws.on('message', (data) => {
        received.push(JSON.parse(data.toString()).seq);
        if (received.length === 1) resolve();
      });
      ws.on('error', reject);
    });

    publishBall('demo', { type: 'ball', matchId: 'demo', seq: 2, runs: 1, extra: null, wicket: null });
    await new Promise((resolve) => {
      ws.on('message', () => {
        if (received.length === 2) resolve();
      });
    });
    expect(received).toEqual([1, 2]);
    ws.close();

    await Ball.create(sampleBall(3));
    const again = [];
    const reconnect = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=2`);
    await new Promise((resolve, reject) => {
      reconnect.on('message', (data) => {
        again.push(JSON.parse(data.toString()).seq);
        resolve();
      });
      reconnect.on('error', reject);
    });
    expect(again).toEqual([3]);
    reconnect.close();
    await new Promise((resolve) => server.close(resolve));
  });
});
