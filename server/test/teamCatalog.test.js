import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { assertAmuHackDatabase, readTeamCatalog, seedTeamCatalog, validateTeamRecords, createTeamCatalogRepository } from '../src/services/teamCatalogService.js';

const expected = { hotels: 10, restaurants: 20, 'local-shops': 15, 'fair-prices': 30 };

test('server config selects AMUHack independently of the connection URI path', () => {
  const config = readConfig({ MONGODB_URI: 'mongodb://localhost/old_qudspath' });
  assert.equal(config.mongoDbName, 'AMUHack');
  assert.throws(() => assertAmuHackDatabase({ databaseName: 'old_qudspath' }), /Refusing/);
});

test('all 75 team records load with bilingual names, sources and original nulls', async () => {
  const catalog = await readTeamCatalog();
  assert.deepEqual(Object.fromEntries(Object.entries(catalog).map(([kind, records]) => [kind, records.length])), expected);
  assert(catalog['local-shops'].some(row => row.location.latitude === null));
  assert(catalog.hotels.some(row => row.pricePerNight?.min === null));
  assert(catalog['fair-prices'].every(row => row.catalogScope === 'palestine'));
  assert.throws(() => validateTeamRecords('hotels', [catalog.hotels[0], catalog.hotels[0]]), /duplicate/);
  assert.throws(() => validateTeamRecords('hotels', [{ ...catalog.hotels[0], sources: [] }]), /Invalid/);
  assert.throws(() => validateTeamRecords('hotels', [{ ...catalog.hotels[0], location: { latitude: 110, longitude: 24 } }]), /location/);
});

function mockDb(name = 'AMUHack') {
  const collections = new Map();
  return {
    databaseName: name,
    collections,
    collection(key) {
      if (!collections.has(key)) collections.set(key, new Map());
      const rows = collections.get(key);
      return {
        createIndex: async () => {},
        bulkWrite: async operations => {
          let upsertedCount = 0, modifiedCount = 0;
          for (const { replaceOne } of operations) {
            const old = rows.get(replaceOne.filter.id);
            if (!old) upsertedCount++;
            else if (JSON.stringify(old) !== JSON.stringify(replaceOne.replacement)) modifiedCount++;
            rows.set(replaceOne.filter.id, replaceOne.replacement);
          }
          return { upsertedCount, modifiedCount };
        },
        countDocuments: async () => rows.size,
        find() {
          const values = [...rows.values()].sort((a, b) => a.id.localeCompare(b.id));
          let offset = 0, size = values.length;
          const cursor = {
            sort: () => cursor,
            skip: n => { offset = n; return cursor; },
            limit: n => { size = n; return cursor; },
            toArray: async () => values.slice(offset, offset + size),
          };
          return cursor;
        },
      };
    },
  };
}
test('seed inserts all team catalog records, is repeatable, and rejects another database', async () => {
  const db = mockDb();
  const first = await seedTeamCatalog(db);
  const second = await seedTeamCatalog(db);
  for (const [kind, count] of Object.entries(expected)) {
    assert.equal(first[kind].inserted, count);
    assert.equal(second[kind].inserted, 0);
    assert.equal(second[kind].updated, 0);
    assert.equal(second[kind].total, count);
  }
  assert.equal(db.collections.size, 4);
  const other = mockDb('qudspath');
  await assert.rejects(() => seedTeamCatalog(other), /Refusing/);
  assert.equal(other.collections.size, 0);
});

test('catalog API only exposes known kinds, handles pagination and preserves the source references', async () => {
  const db = mockDb();
  await seedTeamCatalog(db);
  const app = createApp({ isDatabaseReady: async () => true, catalogRepository: createTeamCatalogRepository(() => db) });
  const response = await request(app).get('/api/catalog/fair-prices?page=2&limit=5').expect(200);
  assert.equal(response.body.total, 30);
  assert.equal(response.body.data.length, 5);
  assert.equal(response.body.data[0].id, 'prod_006');
  assert(response.body.data[0].sources.length > 0);
  await request(app).get('/api/catalog/users').expect(404);
  await request(app).get('/api/catalog/hotels?limit=101').expect(400);
  await request(app).get('/api/catalog/hotels?page=-1').expect(400);
  const down = createApp({ isDatabaseReady: async () => false });
  await request(down).get('/api/catalog/hotels').expect(503);
});
