import { readConfig } from '../config.js';
import { createDatabase } from '../db.js';
import { assertAmuHackDatabase, TEAM_CATALOG } from '../services/teamCatalogService.js';

let database;
try {
  database = createDatabase(readConfig());
  await database.start();
  if (!await database.isReady()) throw new Error('Database unavailable');
  const db = assertAmuHackDatabase(database.connection.db);
  const catalogCounts = Object.fromEntries(await Promise.all(Object.entries(TEAM_CATALOG).map(async ([kind, definition]) =>
    [kind, await db.collection(definition.collection).countDocuments({})])));
  console.info(JSON.stringify({ status: 'ready', database: db.databaseName, catalog: catalogCounts }, null, 2));
} catch {
  console.error('AMUHack database check failed. Verify the local connection string, database permissions and network access.');
  process.exitCode = 1;
} finally {
  await database?.stop();
}
