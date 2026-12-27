import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createDatabase } from '../src/db.js';
import { readConfig } from '../src/config.js';
import { createApp } from '../src/app.js';
import { createTeamCatalogRepository, seedTeamCatalog } from '../src/services/teamCatalogService.js';

let mongo, database;
before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'original_should_stay_empty' } });
  database = createDatabase(readConfig({ MONGODB_URI: mongo.getUri(), MONGODB_TIMEOUT_MS: '5000' }));
  await database.start();
  assert(await database.isReady());
});
after(async () => {
  await database?.stop();
  await mongo?.stop();
});

test('isolated database owns all 75 team records and reseeding does not duplicate them', async () => {
  const db = database.connection.db;
  assert.equal(db.databaseName, 'AMUHack');
  const first = await seedTeamCatalog(db);
  const second = await seedTeamCatalog(db);
  assert.equal(Object.values(first).reduce((sum, row) => sum + row.inserted, 0), 75);
  assert.equal(Object.values(second).reduce((sum, row) => sum + row.inserted, 0), 0);
  assert.equal(Object.values(second).reduce((sum, row) => sum + row.total, 0), 75);
  const oldDb = database.connection.getClient().db('original_should_stay_empty');
  const tables = await oldDb.listCollections().toArray();
  assert.equal(tables.length, 0);
  const app = createApp({ isDatabaseReady: () => database.isReady(), catalogRepository: createTeamCatalogRepository(() => db) });
  const health = await request(app).get('/api/health').expect(200);
  assert.equal(health.body.database, 'up');
  const response = await request(app).get('/api/catalog/hotels').expect(200);
  assert.equal(response.body.total, 10);
});
