import dotenv from 'dotenv';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import { AMUHACK_DATABASE } from './services/teamCatalogService.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

function positiveInteger(value, fallback, name, max = 2147483647) {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    throw new Error(`Invalid ${name}`);
  }
  return parsed;
}

function mongoDnsServers(value) {
  if (!value?.trim()) return undefined;
  const servers = value.split(',').map(server => server.trim());
  if (servers.some(server => !isIP(server))) throw new Error('Invalid MONGODB_DNS_SERVERS: use comma-separated IP addresses');
  return Object.freeze(servers);
}

function browserOrigin(value, name) {
  if (!value?.trim()) return '';
  let url;
  try { url = new URL(value); } catch { /* report the setting name without echoing its value */ }
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`Invalid ${name}: expected an HTTP(S) origin`);
  }
  return url.origin;
}

function visionConfig(env) {
  const provider = (env.HERITAGE_VISION_PROVIDER || (env.RENDER === 'true' && env.GEMINI_API_KEY ? 'gemini' : '')).trim().toLowerCase();
  if (provider === 'gemini') {
    // Pin the destination so the shared Gemini key only goes to Google.
    return {
      heritageVisionProvider: 'openai-compatible',
      heritageVisionEndpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      heritageVisionApiKey: env.GEMINI_API_KEY || '',
      heritageVisionModel: 'gemini-3.1-flash-lite',
      retryTransientVisionError: true,
    };
  }
  return {
    heritageVisionProvider: provider,
    heritageVisionEndpoint: env.HERITAGE_VISION_ENDPOINT || '',
    heritageVisionApiKey: env.HERITAGE_VISION_API_KEY || '',
    heritageVisionModel: env.HERITAGE_VISION_MODEL || 'gpt-4o-mini',
  };
}

export function readConfig(env = process.env) {
  const mongoUri = env.MONGODB_URI;
  if (!mongoUri || !/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
    throw new Error('Set MONGODB_URI in server/.env (see server/.env.example)');
  }
  const onRender = env.RENDER === 'true';
  const vision = visionConfig(env);
  const production = env.NODE_ENV === 'production';
  const clientOrigin = browserOrigin(env.CORS_ORIGIN || env.CLIENT_ORIGIN, 'CORS_ORIGIN or CLIENT_ORIGIN');
  const renderOrigin = browserOrigin(env.RENDER_EXTERNAL_URL, 'RENDER_EXTERNAL_URL');
  const clientOrigins = Object.freeze([...new Set([clientOrigin, renderOrigin].filter(Boolean))]);
  return Object.freeze({
    onRender,
    serveFrontend: onRender || production,
    host: onRender ? '0.0.0.0' : env.HOST || '127.0.0.1',
    port: positiveInteger(env.PORT, 3001, 'PORT', 65535),
    mongoUri,
    mongoDnsServers: mongoDnsServers(env.MONGODB_DNS_SERVERS),
    mongoDbName: AMUHACK_DATABASE,
    mongoTimeoutMs: positiveInteger(env.MONGODB_TIMEOUT_MS, 2000, 'MONGODB_TIMEOUT_MS', 10000),
    mongoRetryMs: positiveInteger(env.MONGODB_RETRY_MS, 3000, 'MONGODB_RETRY_MS', 60000),
    adminApiToken: env.ADMIN_API_TOKEN || '',
    clientOrigins,
    secureCookies: onRender || production || env.AUTH_COOKIE_SECURE === 'true',
    mediaProvider: env.MEDIA_PROVIDER || 'cloudinary',
    cloudinaryCloudName: env.CLOUDINARY_CLOUD_NAME || '',
    cloudinaryApiKey: env.CLOUDINARY_API_KEY || '',
    cloudinaryApiSecret: env.CLOUDINARY_API_SECRET || '',
    orsApiKey: env.ORS_API_KEY || '',
    orsBaseUrl: env.ORS_BASE_URL || 'https://api.openrouteservice.org',
    orsProfile: env.ORS_PROFILE || 'foot-walking',
    orsTimeoutMs: positiveInteger(env.ORS_TIMEOUT_MS, 10000, 'ORS_TIMEOUT_MS', 30000),
    aiProvider: env.AI_PROVIDER || (onRender && env.GEMINI_API_KEY ? 'gemini' : 'rules'),
    geminiApiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    aiTimeoutMs: positiveInteger(env.AI_TIMEOUT_MS, 8000, 'AI_TIMEOUT_MS', 30000),
    aiMaxCandidates: positiveInteger(env.AI_MAX_CANDIDATES, 20, 'AI_MAX_CANDIDATES', 100),
    aiMaxOutputTokens: positiveInteger(env.AI_MAX_OUTPUT_TOKENS, 1000, 'AI_MAX_OUTPUT_TOKENS', 4096),
    ...vision,
    heritageVisionTimeoutMs: positiveInteger(env.HERITAGE_VISION_TIMEOUT_MS, vision.retryTransientVisionError ? 40000 : 15000, 'HERITAGE_VISION_TIMEOUT_MS', 60000),
  });
}

