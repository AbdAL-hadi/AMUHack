import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { readNationalLandmarks, seedNationalLandmarks } from '../services/nationalLandmarks.js';

let database;
try {
  if (process.argv.includes('--dry-run')) {
    const records = await readNationalLandmarks();
    const scopes = records.reduce((counts, record) => {
      const scope = record.location.coordinateScope;
      counts[scope] = (counts[scope] || 0) + 1;
      return counts;
    }, {});
    console.info(JSON.stringify({ status: 'validated', records: records.length, scopes, writes: 0 }, null, 2));
  } else {
    database = createDatabase(readConfig());
    await database.start();
    if (!await database.isReady()) throw new Error('Database unavailable');
    const result = await seedNationalLandmarks(database.connection.db);
    console.info(JSON.stringify({ status: 'ready', database: 'AMUHack', collection: 'tourism_landmarks', ...result }, null, 2));
  }
} catch {
  console.error('National landmark import failed. Check dataset, Atlas connection and permissions.');
  process.exitCode = 1;
} finally {
  await database?.stop();
}
