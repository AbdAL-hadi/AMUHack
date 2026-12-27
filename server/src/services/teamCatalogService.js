import { readFile } from 'node:fs/promises';

export const AMUHACK_DATABASE = 'AMUHack';
export const TEAM_CATALOG = Object.freeze({
  hotels: Object.freeze({ file: 'hotels.json', collection: 'tourism_hotels' }),
  restaurants: Object.freeze({ file: 'restaurants.json', collection: 'tourism_restaurants' }),
  'local-shops': Object.freeze({ file: 'local_shops.json', collection: 'tourism_local_shops' }),
  'fair-prices': Object.freeze({ file: 'fair_prices.json', collection: 'tourism_fair_prices' }),
});

export function assertAmuHackDatabase(db) {
  if (!db || db.databaseName !== AMUHACK_DATABASE) {
    throw new Error('Refusing to write outside the AMUHack database');
  }
  return db;
}

const text = value => typeof value === 'string' && value.trim().length > 0;
const bilingual = value => value && text(value.en) && text(value.ar);
const coordinate = (value, max) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= max;
const validSource = value => {
  try { return ['https:', 'http:'].includes(new URL(value).protocol); }
  catch { return false; }
};
const validDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

export function validateTeamRecords(kind, records) {
  const definition = Object.hasOwn(TEAM_CATALOG, kind) ? TEAM_CATALOG[kind] : null;
  if (!definition || !Array.isArray(records) || !records.length) throw new Error('Invalid tourism catalog');
  const ids = new Set();
  return records.map(record => {
    if (!record || !text(record.id) || !/^[a-z]+_\d+$/.test(record.id) || ids.has(record.id)
      || !bilingual(record.name) || !bilingual(record.description) || !text(record.category)
      || !Array.isArray(record.sources) || !record.sources.length || !record.sources.every(validSource)
      || !validDate(record.lastVerified)) throw new Error('Invalid or duplicate record in ' + definition.file);
    ids.add(record.id);

    const x = record.location;
    if (x != null && !(x.latitude === null && x.longitude === null) &&
      !(coordinate(x.latitude, 90) && coordinate(x.longitude, 180))) throw new Error('Invalid location in ' + definition.file);
    const price = record.priceRange ?? record.pricePerNight;
    if (price != null && (price.currency !== 'ILS' ||
      [price.min, price.max].some(v => v !== null && (typeof v !== 'number' || !Number.isFinite(v) || v < 0)) ||
      (price.min !== null && price.max !== null && price.min > price.max))) throw new Error('Invalid price range in ' + definition.file);

    // Keep the team's source records and uncertainty unchanged. This catalog
    // spans Palestine; do not add it to Jerusalem's walking-route graph.
    return { ...record, catalogScope: 'palestine', sourceFile: 'data/' + definition.file };
  });
}

export async function readTeamCatalog(dataUrl = new URL('../../../data/', import.meta.url)) {
  const pairs = await Promise.all(Object.entries(TEAM_CATALOG).map(async ([kind, definition]) => {
    const records = JSON.parse(await readFile(new URL(definition.file, dataUrl), 'utf8'));
    return [kind, validateTeamRecords(kind, records)];
  }));
  return Object.fromEntries(pairs);
}

export async function seedTeamCatalog(db, dataUrl) {
  assertAmuHackDatabase(db);
  // Validate every file before any write is performed.
  const catalog = await readTeamCatalog(dataUrl);
  const result = {};
  for (const [kind, records] of Object.entries(catalog)) {
    const collection = db.collection(TEAM_CATALOG[kind].collection);
    await collection.createIndex({ id: 1 }, { unique: true });
    await collection.createIndex({ category: 1 });
    const written = await collection.bulkWrite(records.map(record => ({
      replaceOne: { filter: { id: record.id }, replacement: record, upsert: true },
    })));
    result[kind] = {
      records: records.length,
      inserted: written.upsertedCount,
      updated: written.modifiedCount,
      total: await collection.countDocuments({}),
    };
  }
  return result;
}

export function createTeamCatalogRepository(dbProvider) {
  return {
    async list(kind, { page = 1, limit = 50 } = {}) {
      if (!Object.hasOwn(TEAM_CATALOG, kind)) throw new Error('Unknown catalog kind');
      const collection = dbProvider().collection(TEAM_CATALOG[kind].collection);
      const [data, total] = await Promise.all([
        collection.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).skip((page - 1) * limit).limit(limit).toArray(),
        collection.countDocuments({}),
      ]);
      return { data, total, page, limit };
    },
  };
}
