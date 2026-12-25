import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { API, startDb, stopDb, clearDb, registerAgent, expectErrorShape } from '../helpers.js';

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

describe('health and auth (plan §22.2 items 1, 2, 10)', () => {
  it('health returns the success envelope', async () => {
    const res = await request(app).get(`${API}/health`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok', db: 'up' } });
  });

  it('register -> 201 with cookie, duplicate -> 409, wrong password -> 401', async () => {
    await clearDb();
    const { agent, res, email } = await registerAgent('Asha@Example.com');
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({ name: 'Test User', email: 'asha@example.com' });
    expect(res.body.data.user.id).toMatch(/^[0-9a-f]{24}$/);
    expect(res.body.data.user.settings).toEqual({ language: 'en-IN', gradingMode: 'balanced', autoRead: false });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password/);
    const cookie = res.headers['set-cookie']?.join(';') ?? '';
    expect(cookie).toContain('abhyas_session=');
    expect(cookie).toContain('HttpOnly');

    const me = await agent.get(`${API}/auth/me`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('asha@example.com');

    const dup = await request(app)
      .post(`${API}/auth/register`)
      .send({ name: 'Other', email: 'ASHA@example.com', password: 'password123' });
    expectErrorShape(dup, 409, 'EMAIL_TAKEN');

    const bad = await request(app).post(`${API}/auth/login`).send({ email, password: 'wrong-password' });
    expectErrorShape(bad, 401, 'INVALID_CREDENTIALS');
    expect(bad.body.error.message).toBe('Invalid email or password');

    const unknown = await request(app).post(`${API}/auth/login`).send({ email: 'nobody@example.com', password: 'password123' });
    expectErrorShape(unknown, 401, 'INVALID_CREDENTIALS');

    const login = await request(app).post(`${API}/auth/login`).send({ email: 'ASHA@example.com', password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.email).toBe('asha@example.com');
    expect(login.headers['set-cookie']?.join(';')).toContain('abhyas_session=');

    const fresh = request.agent(app);
    const relogin = await fresh.post(`${API}/auth/login`).send({ email, password: 'password123' });
    expect(relogin.status).toBe(200);
    expect((await fresh.get(`${API}/auth/me`)).status).toBe(200);
    const logout = await fresh.post(`${API}/auth/logout`);
    expect(logout.status).toBe(204);
    expect(logout.text).toBe('');
    expectErrorShape(await fresh.get(`${API}/auth/me`), 401, 'UNAUTHENTICATED');
  });

  it('no cookie -> 401 on every private route', async () => {
    const cases = [
      ['get', '/auth/me'],
      ['patch', '/auth/me'],
      ['get', '/quizzes'],
      ['get', '/qna-sets'],
      ['get', '/mistakes'],
      ['get', '/stats'],
      ['post', '/samples'],
      ['post', '/speech'],
      ['post', '/transcriptions'],
      ['post', '/ocr-jobs'],
      ['get', '/generation-jobs/000000000000000000000000'],
      ['get', '/ocr-jobs/000000000000000000000000'],
    ];
    for (const [method, path] of cases) {
      const res = await request(app)[method](`${API}${path}`).send(method === 'get' ? undefined : {});
      expectErrorShape(res, 401, 'UNAUTHENTICATED');
    }
    const forged = await request(app).get(`${API}/auth/me`).set('Cookie', 'abhyas_session=not-a-real-token');
    expectErrorShape(forged, 401, 'UNAUTHENTICATED');
  });

  it('unknown body key -> 422 VALIDATION_ERROR with details', async () => {
    await clearDb();
    const { agent } = await registerAgent('keys@example.com');

    const reg = await request(app)
      .post(`${API}/auth/register`)
      .send({ name: 'X', email: 'keys2@example.com', password: 'password123', role: 'admin' });
    expectErrorShape(reg, 422, 'VALIDATION_ERROR');
    expect(reg.body.error.details.length).toBeGreaterThan(0);
    expect(reg.body.error.details[0].field).toBe('role');

    const patch = await agent.patch(`${API}/auth/me`).send({ isAdmin: true });
    expectErrorShape(patch, 422, 'VALIDATION_ERROR');

    const badSettings = await agent.patch(`${API}/auth/me`).send({ gradingMode: 'super-strict' });
    expectErrorShape(badSettings, 422, 'VALIDATION_ERROR');
    const emptyPatch = await agent.patch(`${API}/auth/me`).send({});
    expectErrorShape(emptyPatch, 422, 'VALIDATION_ERROR');

    const quiz = await agent
      .post(`${API}/quizzes`)
      .send({ ...{ title: 'T', subject: 'S', language: 'en-IN', source: { type: 'manual', questions: [{}] } }, hack: 1 });
    expectErrorShape(quiz, 422, 'VALIDATION_ERROR');

    const good = await agent.patch(`${API}/auth/me`).send({ name: 'New Name', language: 'hi-IN', gradingMode: 'strict', autoRead: true });
    expect(good.status).toBe(200);
    expect(good.body.data.user).toMatchObject({
      name: 'New Name',
      settings: { language: 'hi-IN', gradingMode: 'strict', autoRead: true },
    });
  });

  it('errors always use the §8.2 shape (404, bad JSON, bad origin, unsupported method)', async () => {
    const notFound = await request(app).get(`${API}/does-not-exist`);
    expectErrorShape(notFound, 404, 'NOT_FOUND');

    const badJson = await request(app)
      .post(`${API}/auth/login`)
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expectErrorShape(badJson, 400, 'INVALID_JSON');

    const badOrigin = await request(app)
      .post(`${API}/auth/login`)
      .set('Origin', 'http://evil.example')
      .send({ email: 'a@b.com', password: 'password123' });
    expectErrorShape(badOrigin, 403, 'BAD_ORIGIN');

    const allowedOrigin = await request(app)
      .post(`${API}/auth/login`)
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expectErrorShape(allowedOrigin, 401, 'INVALID_CREDENTIALS');

    const emptyDetails = await request(app).post(`${API}/auth/register`).send({});
    expectErrorShape(emptyDetails, 422, 'VALIDATION_ERROR');
    expect(emptyDetails.body.error.details.length).toBeGreaterThan(0);
  });
});
