import express from 'express';
import { TEAM_CATALOG } from '../services/teamCatalogService.js';

function integer(value, fallback, min, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= min && number <= max ? number : null;
}
export function createCatalogRouter({ isDatabaseReady, catalogRepository }) {
  const router = express.Router();
  router.get('/:kind', async (req, res) => {
    if (!Object.hasOwn(TEAM_CATALOG, req.params.kind))
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown catalog' } });
    const page = integer(req.query.page, 1, 1, 10000);
    const limit = integer(req.query.limit, 50, 1, 100);
    if (page === null || limit === null)
      return res.status(400).json({ error: { code: 'INVALID_PAGINATION', message: 'Invalid page or limit' } });
    let ready = false;
    try { ready = await isDatabaseReady(); } catch { /* external database unavailable */ }
    if (!catalogRepository || !ready)
      return res.status(503).json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'Catalog is unavailable' } });
    return res.json(await catalogRepository.list(req.params.kind, { page, limit }));
  });
  return router;
}
