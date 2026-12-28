import express from 'express';

export function createNationalLandmarksRouter({ isDatabaseReady, repository }) {
  const router = express.Router();
  router.get('/', async (_req, res) => {
    let ready = false;
    try { ready = await isDatabaseReady(); } catch { /* database unavailable */ }
    if (!ready || !repository) return res.status(503).json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'National landmark database is unavailable' } });
    const data = await repository.list();
    if (!data.length) return res.status(503).json({ error: { code: 'LANDMARKS_NOT_SEEDED', message: 'National landmarks are not imported yet' } });
    return res.json({ data, total: data.length, source: 'atlas' });
  });
  return router;
}
