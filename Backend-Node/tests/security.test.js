const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const app = require('../src/app');

useTestDatabase();

describe('security basics', () => {
  it('sends helmet headers, and lets other origins show uploaded images', async () => {
    const response = await request(app).get('/health').expect(200);

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('refuses a JSON body over 1 MB', async () => {
    const big = { text: 'x'.repeat(1024 * 1024 + 10) };

    await request(app).post('/api/login').send(big).expect(413);
  });

  it('limits failed sign-ins per IP', async () => {
    const attempt = () =>
      request(app).post('/api/login').send({ phone_no: '03001234567', password: 'wrong-pass1' });

    for (let i = 0; i < 20; i += 1) {
      const response = await attempt();
      expect(response.status).not.toBe(429);
    }
    const blocked = await attempt().expect(429);

    expect(blocked.body.message).toBe('Too many attempts. Please try again in 15 minutes.');
  });
});
