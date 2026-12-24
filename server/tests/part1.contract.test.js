import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { seedDemoMatch } from '../src/services/seed.js';
import { clearDb, connectTestDb, disconnectTestDb } from './helpers/db.js';

const app = createApp();

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await clearDb();
});

describe('GET /api/health', () => {
  it('returns status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('auth', () => {
  const fan = {
    email: 'Asha@Example.com',
    password: 'pitch-side-1',
    name: '  Asha Rao  ',
    role: 'admin',
  };

  it('signs a fan up and ignores a role sent by the client', async () => {
    const res = await request(app).post('/api/auth/signup').send(fan);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      email: 'asha@example.com',
      name: 'Asha Rao',
      role: 'fan',
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const saved = await User.findOne({ email: 'asha@example.com' });
    expect(saved.role).toBe('fan');
    expect(saved.passwordHash).not.toBe(fan.password);
  });

  it('assigns admin only when the email matches ADMIN_EMAIL', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'admin@krikbuzz.test',
      password: 'pitch-side-1',
      name: 'Referee',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
  });

  it('rejects a duplicate email and a bad login', async () => {
    await request(app).post('/api/auth/signup').send(fan);
    const duplicate = await request(app).post('/api/auth/signup').send(fan);
    expect(duplicate.status).toBe(409);

    const ok = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'pitch-side-1',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.user.role).toBe('fan');

    const bad = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'wrong-password',
    });
    expect(bad.status).toBe(401);
    expect(bad.body.token).toBeUndefined();

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ok.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('asha@example.com');

    const missing = await request(app).get('/api/auth/me');
    expect(missing.status).toBe(401);
  });

  it('rejects an incomplete signup', async () => {
    const res = await request(app).post('/api/auth/signup').send({ email: 'nope' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/matches', () => {
  it('lists the seeded demo match', async () => {
    await seedDemoMatch();
    const res = await request(app).get('/api/matches');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({
        id: 'demo',
        teams: ['Harbour Hawks', 'Red Fort Riders'],
        status: 'scheduled',
        currentInnings: 1,
        loop: 1,
        battingTeam: 'Harbour Hawks',
        bowlingTeam: 'Red Fort Riders',
        score: { runs: 0, wickets: 0, overs: '0.0', runRate: 0 },
      }),
    ]);
  });

  it('returns one match and 404 for an unknown id', async () => {
    await seedDemoMatch();
    const found = await request(app).get('/api/matches/demo');
    expect(found.status).toBe(200);
    expect(found.body.id).toBe('demo');

    const missing = await request(app).get('/api/matches/no-such-match');
    expect(missing.status).toBe(404);
  });
});
