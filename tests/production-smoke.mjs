import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const require = createRequire(new URL('../server/package.json', import.meta.url));
const { MongoMemoryServer } = require('mongodb-memory-server');
const { mongo: { MongoClient, ObjectId } } = require('mongoose');
const { WebSocket } = require('ws');
const root = fileURLToPath(new URL('../', import.meta.url));
const publicOrigin = 'https://palestinepath.onrender.com';
const customOrigin = 'https://palestinepath.example';
const model = '/models/jerusalem-old-city-optimized/';

async function availablePort() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  listener.close();
  await once(listener, 'close');
  return port;
}

async function awaitReady(base, server) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) throw new Error('Production server exited before becoming ready');
    const response = await fetch(base + '/api/health', { signal: AbortSignal.timeout(1500) }).catch(() => null);
    if (response?.ok) {
      assert.deepEqual(await response.json(), { status: 'ready', server: 'up', database: 'up' });
      return;
    }
    await delay(150);
  }
  throw new Error('Production API did not become ready');
}

const instance = await MongoMemoryServer.create({ instance: { dbName: 'AMUHack' } });
const mongoUri = instance.getUri();
const client = new MongoClient(mongoUri);
let server, browser, voice;
try {
  const port = await availablePort();
  const base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ['server/src/index.js'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      ...process.env, RENDER: 'true', NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port),
      RENDER_EXTERNAL_URL: publicOrigin, CORS_ORIGIN: customOrigin, MONGODB_URI: mongoUri,
      MONGODB_TIMEOUT_MS: '2000', MONGODB_DNS_SERVERS: '', ADMIN_API_TOKEN: '', AUTH_COOKIE_SECURE: 'false',
      AI_PROVIDER: 'rules', GEMINI_API_KEY: 'smoke-test-provider-placeholder',
    },
  });
  let startupLog = '';
  server.stdout.on('data', chunk => { startupLog += chunk; });
  await awaitReady(base, server);
  assert(startupLog.includes(`0.0.0.0:${port}`));

  const index = await fetch(base);
  assert.equal(index.status, 200);
  assert.equal(index.headers.get('cache-control'), 'no-cache');
  const html = await index.text();
  for (const path of ['/map?scope=jerusalem', '/trips/new', '/tour', '/admin']) {
    assert.equal(await (await fetch(base + path)).text(), html);
  }
  for (const path of ['/api/unknown', '/assets/missing', '/models/missing.gltf', '/.env', '/server/.env']) {
    const response = await fetch(base + path, { headers: { Accept: 'text/html' } });
    assert.equal(response.status, 404, path);
    assert.match(response.headers.get('content-type'), /application\/json/);
  }
  assert.equal((await fetch(base + '/trips/new', { method: 'POST' })).status, 404);
  assert.equal((await fetch(base + '/trips/new', { headers: { Accept: 'application/json' } })).status, 404);
  for (const origin of [publicOrigin, customOrigin, 'https://untrusted.example']) {
    const health = await fetch(base + '/api/health', { headers: { Origin: origin } });
    assert.equal(health.headers.get('access-control-allow-origin'), origin === 'https://untrusted.example' ? null : origin);
    assert.equal(health.headers.get('vary'), 'Origin');
  }
  const jsPath = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert(jsPath);
  const javascript = await fetch(base + jsPath, { method: 'HEAD' });
  assert.equal(javascript.status, 200);
  assert.match(javascript.headers.get('content-type'), /javascript/);

  const manifest = await (await fetch(base + model + 'scene.gltf')).json();
  assert.equal(manifest.buffers[0].uri, 'scene.bin');
  assert.equal(manifest.images.length, 15);
  const bytes = await fetch(base + model + 'scene.bin', { headers: { Range: 'bytes=0-15' } });
  assert.equal(bytes.status, 206);
  assert.equal((await bytes.arrayBuffer()).byteLength, 16);
  for (const { uri } of manifest.images) {
    const texture = await fetch(base + model + uri, { method: 'HEAD' });
    assert.equal(texture.status, 200, uri);
    assert.match(texture.headers.get('content-type'), /^image\//);
  }

  const api = (path, options) => fetch(base + '/api' + path, options);
  assert.equal((await api('/admin/summary')).status, 401);
  const account = { displayName: 'Render Smoke Test', email: 'render-smoke@example.test', password: 'temporary fixture password' };
  const auth = await api('/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: publicOrigin }, body: JSON.stringify(account),
  });
  assert.equal(auth.status, 201);
  const authCookie = auth.headers.get('set-cookie');
  assert.match(authCookie, /HttpOnly/i);
  assert.match(authCookie, /SameSite=Lax/i);
  assert.match(authCookie, /; Secure/i);
  const cookie = authCookie.split(';')[0];
  const accountId = (await auth.json()).data.id;
  const authenticated = { headers: { Cookie: cookie } };
  assert.equal((await api('/auth/me', authenticated)).status, 200);
  assert.equal((await api('/admin/summary', authenticated)).status, 403);
  assert.equal((await api('/admin/places', { ...authenticated, method: 'POST' })).status, 403);
  await client.connect();
  await client.db('AMUHack').collection('users').updateOne({ _id: new ObjectId(accountId) }, { $set: { role: 'admin' } });
  assert.equal((await api('/admin/summary', authenticated)).status, 200);

  assert.equal((await api('/voice/ticket', { method: 'POST', headers: { Origin: 'https://untrusted.example' } })).status, 403);
  const forwarded = '198.51.100.31';
  const ticket = await api('/voice/ticket', { method: 'POST', headers: {
    Origin: publicOrigin, 'CF-Connecting-IP': forwarded, 'X-Forwarded-For': '10.0.0.1',
  } });
  assert.equal(ticket.status, 200);
  const voiceCookie = ticket.headers.get('set-cookie');
  assert.match(voiceCookie, /HttpOnly/i);
  assert.match(voiceCookie, /SameSite=Strict/i);
  assert.match(voiceCookie, /; Secure/i);
  const { token } = await ticket.json();
  const socketUrl = base.replace('http:', 'ws:') + '/api/voice/live';
  const connectVoice = (headers, proof = token) => new WebSocket(socketUrl, ['palestinepath-voice-v1', 'ticket.' + proof], {
    origin: publicOrigin, headers: { Cookie: voiceCookie.split(';')[0], ...headers },
  });
  const wrongAddress = connectVoice({ 'CF-Connecting-IP': '198.51.100.32' });
  const [denied] = await once(wrongAddress, 'error');
  assert.match(denied.message, /403/);
  const proxyHeaders = { 'X-Forwarded-For': '192.0.2.2, 10.0.0.2' };
  const [invalidProof] = await once(connectVoice(proxyHeaders, 'invalid-proof'), 'error');
  assert.match(invalidProof.message, /403/);
  voice = connectVoice(proxyHeaders);
  await once(voice, 'open');
  assert.equal(voice.protocol, 'palestinepath-voice-v1');
  voice.close();
  await once(voice, 'close');
  // Stop after the upgrade so the smoke test never contacts Gemini.

  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  await page.goto(base + '/map?scope=jerusalem');
  await page.getByRole('heading', { name: 'Jerusalem map', exact: true }).waitFor();
  await page.goto(base + '/tour');
  await page.getByRole('button', { name: 'Enter Experience' }).waitFor();
  assert(startupLog.includes('[voice] upgrade-accepted proxy-address-changed'));
  assert(!startupLog.includes(token) && !startupLog.includes(voiceCookie) && !startupLog.includes(forwarded));
  console.log('Production smoke passed: Express deep links, API and asset isolation, model delivery, secure cookies, admin roles, Render origin, and WebSocket upgrade.');
} finally {
  await browser?.close();
  voice?.terminate();
  if (server && server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }
  await client.close();
  await instance.stop();
}
