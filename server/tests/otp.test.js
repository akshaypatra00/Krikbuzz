import request from 'supertest';
import { createApp } from '../src/app.js';
import { OtpCode } from '../src/models/OtpCode.js';
import { hashOtp } from '../src/services/otp.js';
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
  process.env.BREVO_API_KEY = '';
  process.env.BREVO_SENDER_EMAIL = '';
});

describe('email OTP', () => {
  it('does not send when Brevo is not configured', async () => {
    const res = await request(app).post('/api/auth/otp/request').send({
      email: 'asha@example.com',
      name: 'Asha Rao',
    });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/Brevo/);
  });

  it('creates a fan from a valid code and rejects a wrong one', async () => {
    await OtpCode.create({
      email: 'asha@example.com',
      name: 'Asha Rao',
      codeHash: hashOtp('123456'),
      expiresAt: new Date(Date.now() + 60_000),
    });

    const wrong = await request(app).post('/api/auth/otp/verify').send({
      email: 'asha@example.com',
      code: '000000',
    });
    expect(wrong.status).toBe(401);

    const ok = await request(app).post('/api/auth/otp/verify').send({
      email: 'asha@example.com',
      code: '123456',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.user).toMatchObject({
      email: 'asha@example.com',
      name: 'Asha Rao',
      role: 'fan',
    });
    expect(ok.body.token).toEqual(expect.any(String));
  });

  it('assigns admin only for ADMIN_EMAIL', async () => {
    await OtpCode.create({
      email: 'admin@krikbuzz.test',
      name: 'Referee',
      codeHash: hashOtp('654321'),
      expiresAt: new Date(Date.now() + 60_000),
    });
    const res = await request(app).post('/api/auth/otp/verify').send({
      email: 'admin@krikbuzz.test',
      code: '654321',
    });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });
});
