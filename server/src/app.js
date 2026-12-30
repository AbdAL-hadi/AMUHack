import { createTranslationRouter } from './routes/translation.js';
import express from 'express';
import { extname } from 'node:path';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createFeedRouter } from './routes/feed.js';
import { createDiscoveryRouter } from './routes/discovery.js';
import { createEventsRouter } from './routes/events.js';
import { createCommunitiesRouter } from './routes/communities.js';
import { createGuidesRouter } from './routes/guides.js';
import { createVisionRouter } from './routes/vision.js';
import { createGuideRoutesRouter } from './routes/guideRoutes.js';
import { createGuideSessionsRouter } from './routes/guideSessions.js';
import { createJourneysRouter } from './routes/journeys.js';
import { createTripsRouter } from './routes/trips.js';
import { createPassportRouter } from './routes/passport.js';
import { createPlacesRouter } from './routes/places.js';
import { createProfileRouter } from './routes/profile.js';
import { createRoutesRouter } from './routes/routes.js';
import { createNationalLandmarksRouter } from './routes/nationalLandmarks.js';
import { createCatalogRouter } from './routes/catalog.js';
import { createOptionalAuthMiddleware } from './middleware/auth.js';

function notFound(_req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

export function createApp({ voiceTicket, translationKey, isDatabaseReady, authRepository = null, secureCookies = false, clientOrigin = '', clientOrigins = clientOrigin ? [clientOrigin.replace(/\/+$/, '')] : [], frontendDirectory, placeRepository = {}, journeyRepository = {}, tripRepository = {}, passportRepository = {}, feedRepository = {}, guideRouteRepository = {}, guideSessionRepository = {}, eventRepository = {}, communityRepository = {}, mediaStorage = null, adminRepository = {}, routeService = {}, heritageVisionService = null, productVisionService = null, fairPriceService = null, aiRecommendationService = null, adminApiToken = '', catalogRepository = null, nationalLandmarkRepository = null }) {
  const app = express();
  app.disable('x-powered-by');

  const allowedOrigins = new Set(clientOrigins);
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (allowedOrigins.size) res.vary('Origin');
    if (origin && allowedOrigins.has(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Credentials', 'true');
    }
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Accept, Content-Type, X-Admin-Token');
      res.set('Access-Control-Max-Age', '86400');
      return res.status(204).end();
    }
    return next();
  });

  app.use(express.json({ limit: '32kb' }));
  app.use('/api', createOptionalAuthMiddleware(authRepository));

  app.use('/api/translation', createTranslationRouter(translationKey));
  if (voiceTicket) app.post('/api/voice/ticket', voiceTicket);
  app.get('/api/health', async (_req, res) => {
    let ready = false;
    try { ready = await isDatabaseReady(); } catch { /* readiness failure is 503 */ }
    res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'unavailable',
      server: 'up',
      database: ready ? 'up' : 'down',
    });
  });
  app.use('/api/landmarks', createNationalLandmarksRouter({ isDatabaseReady, repository: nationalLandmarkRepository }));
  app.use('/api/catalog', createCatalogRouter({ isDatabaseReady, catalogRepository }));
  app.use('/api/auth', createAuthRouter({ isDatabaseReady, authRepository, secureCookies }));
  app.use('/api/profile', createProfileRouter({ isDatabaseReady, authRepository, passportRepository, journeyRepository, feedRepository }));
  app.use('/api/guide-routes', createGuideRoutesRouter({ isDatabaseReady, guideRouteRepository, routeService }));
  app.use('/api/guide-sessions', createGuideSessionsRouter({ isDatabaseReady, guideSessionRepository }));
  app.use('/api/feed', createFeedRouter({ isDatabaseReady, feedRepository, mediaStorage, adminApiToken }));
  app.use('/api/discovery', createDiscoveryRouter({ isDatabaseReady, journeyRepository, placeRepository, heritageVisionService }));
  app.use('/api/vision', createVisionRouter({ productVisionService, fairPriceService }));
  app.use('/api/places', createPlacesRouter({ isDatabaseReady, placeRepository }));
  app.use('/api/routes', createRoutesRouter({ routeService }));
  app.use('/api/journeys', createJourneysRouter({ isDatabaseReady, journeyRepository, routeService, authEnabled: Boolean(authRepository), aiRecommendationService }));
  app.use('/api/trips', createTripsRouter({ isDatabaseReady, tripRepository, journeyRepository, routeService, authEnabled: Boolean(authRepository), aiRecommendationService }));
  app.use('/api/passport', createPassportRouter({ isDatabaseReady, passportRepository, authEnabled: Boolean(authRepository) }));
  app.use('/api/events', createEventsRouter({ isDatabaseReady, eventRepository }));
  app.use('/api/communities', createCommunitiesRouter({ isDatabaseReady, communityRepository, eventRepository }));
  app.use('/api/guides', createGuidesRouter({ isDatabaseReady, communityRepository }));
  app.use('/api/admin', createAdminRouter({ isDatabaseReady, adminRepository, eventRepository, communityRepository, adminApiToken }));

  app.use('/api', notFound);
  if (frontendDirectory) {
    app.use(express.static(frontendDirectory, { index: false, redirect: false }));
    app.get(/.*/, (req, res, next) => {
      const pathname = req.path;
      const staticPath = extname(pathname) || /\/(?:\.|%2e)/i.test(pathname) || /^\/(?:assets|models|images|fonts)(?:\/|$)/i.test(pathname);
      if (staticPath || !req.accepts('html')) return next();
      res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: frontendDirectory });
    });
  }
  app.use(notFound);
  app.use((error, _req, res, _next) => {
    if (error?.code === 11000) {
      return res.status(409).json({ error: { code: 'DUPLICATE_RESOURCE', message: 'Resource already exists' } });
    }
    const badJson = error.type === 'entity.parse.failed';
    const tooLarge = error.type === 'entity.too.large';
    return res.status(badJson ? 400 : tooLarge ? 413 : 500).json({
      error: {
        code: badJson ? 'INVALID_JSON' : tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INTERNAL_ERROR',
        message: badJson ? 'Invalid JSON body' : tooLarge ? 'Request body too large' : 'Unexpected server error',
      },
    });
  });
  return app;
}


