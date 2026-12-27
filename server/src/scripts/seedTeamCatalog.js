import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { seedTeamCatalog } from '../services/teamCatalogService.js';

let database;
try {
  database = createDatabase(readConfig());
  await database.start();
  if (!await database.isReady()) throw new Error('Database unavailable');
  const result = await seedTeamCatalog(database.connection.db);
  console.info(JSON.stringify({ status: 'ready', database: 'AMUHack', catalog: result }, null, 2));
} catch {
  console.error('AMUHack catalog seed failed. Verify the local connection, permissions and data files.');
  process.exitCode = 1;
} finally {
  await database?.stop();
}
