import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createVoiceRelay } from './services/voiceRelay.js';
import { readConfig } from './config.js';
import { createDatabase } from './db.js';
import { createApp } from './app.js';
import { createAdminRepository } from './repositories/adminRepository.js';
import { createAuthRepository } from './repositories/authRepository.js';
import { createJourneyRepository } from './repositories/journeyRepository.js';
import { createTripRepository } from './repositories/tripRepository.js';
import { createGuideRouteRepository } from './repositories/guideRouteRepository.js';
import { createGuideSessionRepository } from './repositories/guideSessionRepository.js';
import { createPassportRepository } from './repositories/passportRepository.js';
import { createPlaceRepository } from './repositories/placeRepository.js';
import { createOrsService } from './services/orsService.js';
import { createAiRecommendationService } from './services/aiRecommendationService.js';
import { createHeritageVisionService } from './services/heritageVisionService.js';
import { createProductVisionService } from './services/productVisionService.js';
import { createFairPriceService } from './services/fairPriceService.js';
import { createCloudinaryStorage } from './services/mediaStorage.js';
import { createFeedRepository } from './repositories/feedRepository.js';
import { createEventRepository } from './repositories/eventRepository.js';
import { createCommunityRepository } from './repositories/communityRepository.js';
import { createNationalLandmarkRepository } from './services/nationalLandmarks.js';
import { createTeamCatalogRepository } from './services/teamCatalogService.js';

let config;
let frontendDirectory;
try {
  config = readConfig();
  if (config.serveFrontend) {
    const dist = new URL('../../dist/', import.meta.url);
    if (!statSync(new URL('index.html', dist), { throwIfNoEntry: false })?.isFile()) {
      throw new Error('Missing dist/index.html. Run npm run build from the project root before starting the production server.');
    }
    frontendDirectory = fileURLToPath(dist);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const database = createDatabase(config);
const placeRepository = createPlaceRepository(database.models);
const voice = createVoiceRelay({ config, repository: placeRepository, Event: database.models.Event });
const app = createApp({
  voiceTicket: voice.ticket,
  translationKey: config.geminiApiKey,
  isDatabaseReady: () => database.isReady(),
  authRepository: createAuthRepository(database.models),
  secureCookies: config.secureCookies,
  clientOrigins: config.clientOrigins,
  frontendDirectory,
  placeRepository,
  journeyRepository: createJourneyRepository(database.models),
  tripRepository: createTripRepository(database.models),
  guideRouteRepository: createGuideRouteRepository(database.models),
  guideSessionRepository: createGuideSessionRepository(database.models),
  passportRepository: createPassportRepository(database.models),
  feedRepository: createFeedRepository(database.models),
  eventRepository: createEventRepository(database.models),
  communityRepository: createCommunityRepository(database.models),
  mediaStorage: createCloudinaryStorage(config),
  adminRepository: createAdminRepository(database.models),
  routeService: createOrsService(config),
  aiRecommendationService: createAiRecommendationService(config),
  heritageVisionService: createHeritageVisionService(config),
  productVisionService: createProductVisionService(config),
  fairPriceService: createFairPriceService({ teamRecords: JSON.parse(readFileSync(new URL('../../data/fair_prices.json', import.meta.url), 'utf8')) }),
  adminApiToken: config.adminApiToken,
  nationalLandmarkRepository: createNationalLandmarkRepository(() => database.connection.db),
  catalogRepository: createTeamCatalogRepository(() => database.connection.db),
});
let closing = false;
let serverStarted = false;
const server = app.listen(config.port, config.host);
voice.attach(server);

function shutdown(exitCode = 0) {
  if (closing) return;
  closing = true;
  voice.close();
  const deadline = setTimeout(() => process.exit(exitCode), 5000);
  deadline.unref();

  const finish = async () => {
    try { await database.stop(); } catch { /* cleanup must not mask the startup error */ }
    clearTimeout(deadline);
    process.exit(exitCode);
  };

  if (!serverStarted && !server.listening) {
    void finish();
    return;
  }
  server.close(() => { void finish(); });
  server.closeIdleConnections?.();
}

server.once('listening', () => {
  serverStarted = true;
  console.info(`QudsPath API: http://${config.host}:${config.port}`);
  void database.start();
});

server.once('error', error => {
  if (error?.code === 'EADDRINUSE') {
    console.error(`API could not start: ${config.host}:${config.port} is already in use. Stop the process using this port, then retry.`);
  } else {
    console.error(`API could not start on ${config.host}:${config.port}.`);
  }
  shutdown(1);
});
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());


