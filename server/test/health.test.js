import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';

test('health returns 200 and minimal readiness JSON when database is ready', async () => {
  const app = createApp({ isDatabaseReady: async () => true });
  const response = await request(app).get('/api/health').expect(200);
  assert.deepEqual(response.body, { status: 'ready', server: 'up', database: 'up' });
  assert.equal(response.headers['cache-control'], 'no-store');
});

test('health reflects loss and recovery on subsequent requests', async () => {
  let ready = false;
  const app = createApp({ isDatabaseReady: async () => ready });
  await request(app).get('/api/health').expect(503, { status: 'unavailable', server: 'up', database: 'down' });
  ready = true;
  await request(app).get('/api/health').expect(200);
  ready = false;
  await request(app).get('/api/health').expect(503);
});

test('database errors are contained and do not leak credentials', async () => {
  const app = createApp({ isDatabaseReady: async () => { throw new Error('mongodb://private:secret@host/db'); } });
  const response = await request(app).get('/api/health').expect(503);
  assert.deepEqual(response.body, { status: 'unavailable', server: 'up', database: 'down' });
});

test('unknown routes and malformed JSON use the common error format', async () => {
  const app = createApp({ isDatabaseReady: async () => true });
  await request(app).get('/unknown').expect(404, { error: { code: 'NOT_FOUND', message: 'Route not found' } });
  const response = await request(app).post('/unknown').set('Content-Type', 'application/json').send('{secret').expect(400);
  assert.deepEqual(response.body, { error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } });
});

test('config rejects missing URI and invalid numeric settings without leaking values', () => {
  assert.throws(() => readConfig({}), /Set MONGODB_URI/);
  assert.throws(() => readConfig({ MONGODB_URI: 'mongodb://localhost/test', PORT: '65536' }), /Invalid PORT/);
  assert.throws(() => readConfig({ MONGODB_URI: 'mongodb://localhost/test', MONGODB_TIMEOUT_MS: '20000' }), /Invalid MONGODB_TIMEOUT_MS/);
});

test('MongoDB uses system DNS unless an explicit list of resolver IPs is supplied', () => {
  const env = { MONGODB_URI: 'mongodb://localhost/test' };
  assert.equal(readConfig(env).mongoDnsServers, undefined);
  assert.deepEqual(readConfig({ ...env, MONGODB_DNS_SERVERS: '127.0.0.1, ::1' }).mongoDnsServers, ['127.0.0.1', '::1']);
  assert.throws(() => readConfig({ ...env, MONGODB_DNS_SERVERS: 'invalid.example' }), /Invalid MONGODB_DNS_SERVERS/);
});

test('Render enables the production frontend and secure cookies on the supplied port and public origins', () => {
  const env = { MONGODB_URI: 'mongodb://localhost/test', PORT: '13200', HOST: '127.0.0.1',
    RENDER: 'true', RENDER_EXTERNAL_URL: 'https://palestinepath.onrender.com/',
    CORS_ORIGIN: 'https://palestinepath.example', AUTH_COOKIE_SECURE: 'false' };
  const config = readConfig(env);
  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.port, 13200);
  assert.equal(config.serveFrontend, true);
  assert.equal(config.secureCookies, true);
  assert.deepEqual(config.clientOrigins, ['https://palestinepath.example', 'https://palestinepath.onrender.com']);
  const local = readConfig({ MONGODB_URI: env.MONGODB_URI });
  assert.equal(local.host, '127.0.0.1');
  assert.equal(local.serveFrontend, false);
  assert.equal(local.secureCookies, false);
  assert.throws(() => readConfig({ ...env, RENDER_EXTERNAL_URL: 'https://palestinepath.onrender.com/path' }), /Invalid RENDER_EXTERNAL_URL/);
});
