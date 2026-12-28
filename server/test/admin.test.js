import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

function repository() {
  return {
    async summary() { return { data: { totalPlaces: 1, publishedPlaces: 1, unpublishedPlaces: 0, totalRouteEdges: 1, localImpactPlaces: 1, dataQualityWarningsCount: 2 } }; },
    async quality() { return { data: { warnings: [{ type: 'missing_opening_hours', message: 'Missing opening hours' }], warningsCount: 1 } }; },
    async listPlaces() { return { data: [{ id: '111111111111111111111111', slug: 'demo', published: true }], meta: { count: 1 } }; },
    async createPlace(payload) { return payload.slug === 'dupe' ? { error: 'DUPLICATE_SLUG' } : { data: { id: '111111111111111111111111', ...payload } }; },
    async updatePlace(id, payload) { return id.startsWith('2') ? { error: 'NOT_FOUND' } : { data: { id, ...payload } }; },
    async publishPlace(id, published) { return { data: { id, published } }; },
    async archivePlace(id) { return { data: { id, archived: true, published: false } }; },
    async listRoutes() { return { data: [{ id: '333333333333333333333333', walkingMinutes: 4 }], meta: { count: 1 } }; },
    async createRoute(payload) { return { data: { id: '333333333333333333333333', ...payload } }; },
    async updateRoute(id, payload) { return id.startsWith('2') ? { error: 'NOT_FOUND' } : { data: { id, ...payload } }; },
    async archiveRoute(id) { return { data: { id, archived: true } }; },
  };
}

function adminApp(options = {}) {
  return createApp({
    isDatabaseReady: async () => true,
    adminRepository: repository(),
    authRepository: {
      async getUserBySessionToken(token) {
        return { id: 'test-user', role: token === 'test-admin-session' ? 'admin' : 'user' };
      },
    },
    ...options,
  });
}

function asAdmin(app) {
  return request.agent(app).set('Cookie', 'qudspath_session=test-admin-session');
}

test('admin summary, quality, place list, and place mutations return clean responses', async () => {
  const admin = asAdmin(adminApp());
  const summary = await admin.get('/api/admin/summary').expect(200);
  assert.equal(summary.body.data.totalPlaces, 1);
  const quality = await admin.get('/api/admin/quality').expect(200);
  assert.equal(quality.body.data.warningsCount, 1);
  const places = await admin.get('/api/admin/places').expect(200);
  assert.equal(places.body.meta.count, 1);
  await admin.post('/api/admin/places').send({ slug: 'dupe' }).expect(409, {
    error: { code: 'DUPLICATE_PLACE_SLUG', message: 'Place slug already exists' },
  });
  await admin.post('/api/admin/places').send({ slug: 'new-place' }).expect(201);
  await admin.patch('/api/admin/places/bad-id').send({}).expect(400, {
    error: { code: 'INVALID_PLACE_ID', message: 'Invalid place id' },
  });
  await admin.patch('/api/admin/places/222222222222222222222222').send({}).expect(404, {
    error: { code: 'ADMIN_RECORD_NOT_FOUND', message: 'Admin record not found' },
  });
  await admin.patch('/api/admin/places/111111111111111111111111/publish').send({ published: false }).expect(200);
  await admin.delete('/api/admin/places/111111111111111111111111').expect(200);
});

test('admin route edge CRUD endpoints validate ids', async () => {
  const admin = asAdmin(adminApp());
  await admin.get('/api/admin/routes').expect(200);
  await admin.post('/api/admin/routes').send({ walkingMinutes: 5 }).expect(201);
  await admin.patch('/api/admin/routes/bad-id').send({}).expect(400, {
    error: { code: 'INVALID_ROUTE_ID', message: 'Invalid route id' },
  });
  await admin.patch('/api/admin/routes/222222222222222222222222').send({}).expect(404);
  await admin.delete('/api/admin/routes/333333333333333333333333').expect(200);
});

test('place and route writes require the configured token in addition to the admin session', async () => {
  const app = adminApp({ adminApiToken: 'test-admin-token' });
  const admin = asAdmin(app);
  await admin.get('/api/admin/summary').expect(200);
  await request(app).post('/api/admin/places').set('X-Admin-Token', 'test-admin-token').send({}).expect(401);
  await admin.post('/api/admin/places').send({ slug: 'new-place' }).expect(401, {
    error: { code: 'ADMIN_TOKEN_REQUIRED', message: 'Admin token required' },
  });
  await admin.post('/api/admin/places').set('X-Admin-Token', 'test-admin-token').send({ slug: 'new-place' }).expect(201);
});

test('every admin API group rejects guests and non-admin accounts', async () => {
  const app = adminApp();
  for (const endpoint of ['summary', 'quality', 'places', 'routes', 'events', 'communities', 'guides']) {
    const path = '/api/admin/' + endpoint;
    await request(app).get(path).expect(401);
    await request(app).get(path).set('Cookie', 'qudspath_session=test-user-session').expect(403);
  }
  await request(app).post('/api/admin/routes').set('Cookie', 'qudspath_session=test-user-session').send({}).expect(403);
});
