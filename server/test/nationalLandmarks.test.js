import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { readNationalLandmarks, seedNationalLandmarks, validateNationalLandmarks, LANDMARK_COLLECTION } from '../src/services/nationalLandmarks.js';
import { createNationalLandmarksRouter } from '../src/routes/nationalLandmarks.js';

test('national exploration dataset covers 200 unique records and all 16 governorates without routing permission', async () => {
  const records = await readNationalLandmarks();
  assert.equal(records.length, 200);
  assert.equal(new Set(records.map(r => r.location.governorate.en)).size, 16);
  assert.equal(records.filter(r => r.location.coordinateScope === 'site_reference').length, 37);
  assert.equal(records.filter(r => r.location.coordinateScope === 'locality_reference').length, 154);
  assert.equal(records.filter(r => r.location.coordinateScope === 'governorate_reference').length, 9);
  assert.ok(records.every(r => r.routePlanningAllowed === false));
  assert.throws(() => validateNationalLandmarks([{ ...records[0], routePlanningAllowed: true }]));
  assert.throws(() => validateNationalLandmarks([records[0], records[0]]));
  assert.throws(() => validateNationalLandmarks([{ ...records[0], location: { ...records[0].location, latitude: null } }]));
});
test('seed targets only AMUHack dedicated collection and is repeatable', async () => {
  const saved = new Map();
  const db = { databaseName: 'AMUHack', collection(name) {
    assert.equal(name, LANDMARK_COLLECTION);
    return { createIndex: async () => {}, countDocuments: async () => saved.size,
      bulkWrite: async operations => {
        let upsertedCount = 0;
        for (const {replaceOne} of operations) {
          assert.equal(replaceOne.upsert, true);
          if (!saved.has(replaceOne.filter.id)) upsertedCount++;
          saved.set(replaceOne.filter.id, replaceOne.replacement);
        }
        return { upsertedCount, modifiedCount: 0 };
      },
    };
  }};
  assert.equal((await seedNationalLandmarks(db)).inserted, 200);
  assert.equal((await seedNationalLandmarks(db)).inserted, 0);
  assert.equal(saved.size, 200);
  await assert.rejects(seedNationalLandmarks({...db,databaseName:'QudsPath'}), /Refusing/);
});
test('national API exposes live records separately and reports no import and unavailable DB honestly', async () => {
  const data = await readNationalLandmarks();
  const app = express();
  let ready=true, records=data;
  app.use('/api/landmarks',createNationalLandmarksRouter({isDatabaseReady:async()=>ready,repository:{list:async()=>records}}));
  const response = await request(app).get('/api/landmarks').expect(200);
  assert.equal(response.body.total,200);
  assert.equal(response.body.source,'atlas');
  records=[]; await request(app).get('/api/landmarks').expect(503);
  ready=false; await request(app).get('/api/landmarks').expect(503);
});
