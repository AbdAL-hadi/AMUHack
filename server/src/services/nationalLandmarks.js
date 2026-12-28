import { readFile } from 'node:fs/promises';
import { assertAmuHackDatabase } from './teamCatalogService.js';

export const LANDMARK_COLLECTION = 'tourism_landmarks';
const FILE = new URL('../../../palestine-tourism-landmarks.json', import.meta.url);
const SCOPES = new Set(['site_reference', 'locality_reference', 'governorate_reference']);
const bilingual = value => typeof value?.ar === 'string' && value.ar.trim() && typeof value?.en === 'string' && value.en.trim();
const safeSource = value => {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; }
  catch { return false; }
};

export function validateNationalLandmarks(records) {
  if (!Array.isArray(records) || records.length < 1) throw new Error('National landmark dataset is empty');
  const ids = new Set();
  for (const record of records) {
    const p = record.location;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id ?? '') || ids.has(record.id) ||
        !bilingual(record.name) || !bilingual(record.description) || !bilingual(p?.governorate) ||
        !p || !Number.isFinite(p.latitude) || !Number.isFinite(p.longitude) ||
        p.latitude < 31.1 || p.latitude > 32.7 || p.longitude < 34.15 || p.longitude > 35.7 ||
        !SCOPES.has(p.coordinateScope) || !safeSource(p.coordinateSource) || !p.coordinateReferenceName ||
        record.routePlanningAllowed !== false || !Array.isArray(record.sources) || !record.sources.length ||
        !record.sources.every(s => safeSource(s.url))) throw new Error('Invalid national landmark: ' + record.id);
    ids.add(record.id);
  }
  return records;
}

export async function readNationalLandmarks(file = FILE) {
  return validateNationalLandmarks(JSON.parse(await readFile(file, 'utf8')));
}

// Dedicated exploration collection. Never touch the existing Jerusalem route graph.
export async function seedNationalLandmarks(db, file = FILE) {
  assertAmuHackDatabase(db);
  const records = await readNationalLandmarks(file);
  const collection = db.collection(LANDMARK_COLLECTION);
  await collection.createIndex({ id: 1 }, { unique: true });
  await collection.createIndex({ 'location.governorate.en': 1 });
  const result = await collection.bulkWrite(records.map(record => ({
    replaceOne: { filter: { id: record.id }, replacement: record, upsert: true },
  })));
  return { records: records.length, inserted: result.upsertedCount, updated: result.modifiedCount, total: await collection.countDocuments({}) };
}

export function createNationalLandmarkRepository(dbProvider) {
  return {
    async list() {
      const records = await dbProvider().collection(LANDMARK_COLLECTION).find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray();
      return records.length ? validateNationalLandmarks(records) : [];
    },
  };
}
