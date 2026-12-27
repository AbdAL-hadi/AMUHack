// Opt-in live API smoke test. Run against a separately started local AMUHack server.
// Only previews and image analysis are requested; no users, trips or seeds are written.
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';

const options = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => {
  const [key, ...value] = a.slice(2).split('=');
  return [key, value.length ? value.join('=') : true];
}));
const help = 'Usage: node src/scripts/liveSmoke.js [--base=http://127.0.0.1:3001] [--origin=http://127.0.0.1:5173] [--heritage-image=PATH] [--product-image=PATH] [--voice]';
if (options.help) { console.log(help); process.exit(0); }
if (Object.keys(options).some(k => !['base','origin','heritage-image','product-image','voice'].includes(k))) {
  console.error(help); process.exit(1);
}
const base = new URL(options.base || 'http://127.0.0.1:3001');
const origin = new URL(options.origin || 'http://127.0.0.1:5173').origin;
if (!['127.0.0.1','localhost','[::1]'].includes(base.hostname) || !['http:','https:'].includes(base.protocol) || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
  console.error('Use a local server root URL without credentials.'); process.exit(1);
}
const sessionId = randomUUID();
const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0,10);
const outcome = [];
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const report = (feature, status, detail) => { outcome.push({ feature, status, detail }); console.log(`${status} ${feature}: ${detail}`); };
async function json(path, { body, form, headers = {} } = {}) {
  let r;
  try { r = await fetch(new URL('/api' + path, base), {
    method: body || form ? 'POST' : 'GET', headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : form, signal: AbortSignal.timeout(120000),
  }); } catch { throw new Error('Local API connection failed or timed out'); }
  let data; try { data = await r.json(); } catch { throw new Error('HTTP ' + r.status + ' (non-JSON response)'); }
  if (!r.ok) {
    const code = data?.error?.code;
    throw new Error('HTTP ' + r.status + (typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? ' ' + code : ''));
  }
  return { data, headers: r.headers };
}
async function task(name, run) {
  try { await run(); } catch (error) { report(name,'FAIL', error.message); }
}
function nearJerusalem(p) {
  const [lon, lat] = p.location?.coordinates ?? [];
  return p.dataMode === 'verified' && p.slug && Number.isFinite(lon) && Number.isFinite(lat) &&
    Math.hypot((lat - 31.78) * 111, (lon - 35.23) * 94) <= 8;
}
function verifyStops(stops, allowed, seen = new Set()) {
  assert(Array.isArray(stops) && stops.length, 'No itinerary stops returned');
  for (const stop of stops) {
    const id = String(stop.placeId);
    assert(allowed.has(id), 'A stop is outside the verified catalog');
    assert(!seen.has(id), 'Duplicate stop returned'); seen.add(id);
  }
  return seen;
}
async function imageForm(file) {
  assert(typeof file === 'string', 'Provide an image path');
  const mime = { '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp' }[extname(file).toLowerCase()];
  assert(mime, 'Use JPEG, PNG or WebP');
  let bytes; try { bytes = await readFile(file); } catch { throw new Error('Image could not be read'); }
  assert(bytes.length > 0 && bytes.length <= 5 * 1024 * 1024, 'Image must be between 1 byte and 5 MB');
  const form = new FormData(); form.append('image', new Blob([bytes], { type: mime }), basename(file)); return form;
}
const sanitize = s => String(s ?? '').replace(/[\r\n\t]/g,' ').slice(0,100);
const confidence = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
const mock = x => /mock provider|does not (inspect|perform real image recognition)/i.test(JSON.stringify(x));

let places = [];
await task('Health + catalog', async () => {
  const {data: health} = await json('/health');
  assert(health.status === 'ready' && health.database === 'up', 'Database not ready');
  const {data: catalog} = await json('/places');
  assert(Array.isArray(catalog.data), 'Invalid catalog shape');
  places = catalog.data.filter(nearJerusalem);
  assert(places.filter(p => p.placeType === 'attraction').length >= 2, 'Not enough verified Jerusalem attractions');
  const counts = [];
  for (const kind of ['hotels','restaurants','local-shops','fair-prices']) {
    const {data} = await json(`/catalog/${kind}`);
    assert(Array.isArray(data.data) && Number.isInteger(data.total) && data.total > 0, 'Empty or invalid ' + kind + ' catalog');
    counts.push(`${kind}=${data.total}`);
  }
  report('Health + catalog','PASS', `${places.length} verified nearby places; ${counts.join(', ')}`);
});

const walking = places.filter(p => p.placeType === 'attraction' && p.mapVisibility !== false && p.visitMinutes > 0);
const allowed = new Set(walking.map(p => String(p.id)));
const start = walking.find(p => p.slug === 'damascus-gate-bab-al-amud') || walking[0];
await task('AI day planner', async () => {
  assert(start, 'Catalog prerequisite missing');
  const [longitude,latitude] = start.location.coordinates;
  const {data:{data:p}} = await json('/journeys/preview', {body:{sessionId,selectedDate:tomorrow,startLocation:start.name.en,startCoordinates:{latitude,longitude},availableHours:6,budgetMinor:20000,currency:'ILS',preferredLanguage:'ar',interests:['history','culture'],accessibilityRequirements:[],includeRestaurants:false,pace:'balanced',curatedPlaceSlugs:walking.map(p=>p.slug)}});
  verifyStops(p.orderedStops,allowed);
  assert(Number.isFinite(p.estimatedTotalDurationMinutes) && p.estimatedTotalDurationMinutes <= 360, 'Itinerary exceeds 6-hour limit');
  assert(p.recommendationSource === 'ai', 'Planner returned rules/Fallback, not AI');
  report('AI day planner','PASS', `AI ranked ${p.orderedStops.length} validated stops; ${p.estimatedTotalDurationMinutes} min; route=${sanitize(p.routeSource || 'estimated')}`);
});
await task('AI multi-day planner', async () => {
  assert(start, 'Catalog prerequisite missing');
  const [longitude,latitude] = start.location.coordinates;
  const {data:{data:p}} = await json('/trips/preview', {body:{sessionId,arrivalDate:tomorrow,days:2,totalBudgetMinor:150000,availableHoursPerDay:6,mode:'automatic',interests:['history','culture'],customDays:[],pace:'balanced',preferredLanguage:'ar',currency:'ILS',startLocation:'Jerusalem',startCoordinates:{latitude,longitude},allowedPlaceSlugs:places.filter(p => p.placeType !== 'attraction' || allowed.has(String(p.id))).map(p=>p.slug)}});
  assert(p.days?.length === 2, 'Expected exactly two days');
  const seen = new Set(), tripAllowed = new Set(places.filter(x => x.placeType !== 'hotel').map(x => String(x.id)));
  for (const d of p.days) {
    verifyStops(d.journey.orderedStops,tripAllowed,seen);
    assert(Number.isFinite(d.journey.estimatedTotalDurationMinutes) && d.journey.estimatedTotalDurationMinutes <= 360, 'Daily itinerary exceeds 6-hour limit');
  }
  assert(p.plannerSource === 'ai', 'Trip returned rules/Fallback, not AI');
  report('AI multi-day planner','PASS', `AI planned two days with ${seen.size} unique catalog stops`);
});

await task('AI heritage scanner', async () => {
  if (!options['heritage-image']) return report('AI heritage scanner','SKIP','Provide --heritage-image with a public landmark photo');
  const form = await imageForm(options['heritage-image']); form.append('preferredLanguage','ar');
  const {data:{data:r}} = await json('/discovery/analyze',{form});
  assert(!mock(r), 'Mock Vision provider detected');
  assert(['identified','uncertain','unsupported'].includes(r.status) && confidence(r.confidence), 'Invalid recognition result');
  report('AI heritage scanner','REVIEW', `status=${r.status}, confidence=${r.confidence}, subject=${sanitize(r.subject?.en || r.subject?.ar)}; compare against photo and confirm real server provider`);
});
await task('AI fair-price scanner', async () => {
  if (!options['product-image']) return report('AI fair-price scanner','SKIP','Provide --product-image with a known labeled product photo');
  const {data:r} = await json('/vision/fair-price',{form:await imageForm(options['product-image'])});
  assert(!mock(r), 'Mock Vision provider detected');
  assert(typeof r.recognition?.recognized === 'boolean' && confidence(r.recognition.confidence), 'Invalid product recognition');
  if (r.pricing) assert(['ILS','NIS'].includes(r.pricing.currency) && Number.isFinite(r.pricing.min) && Number.isFinite(r.pricing.max) && r.pricing.min >= 0 && r.pricing.max >= r.pricing.min, 'Invalid reference price');
  report('AI fair-price scanner','REVIEW', `product=${sanitize(r.recognition.productName || 'unknown')}, confidence=${r.recognition.confidence}, reference=${r.pricing ? `${r.pricing.min}-${r.pricing.max} ${r.pricing.currency}`:'not available'}; compare against package and source`);
});

await task('Gemini Live voice relay', async () => {
  if (!options.voice) return report('Gemini Live voice relay','SKIP','Pass --voice to use one real provider session');
  const {WebSocket} = await import('ws');
  const {data: ticket,headers} = await json('/voice/ticket',{body:{},headers:{Origin:origin}});
  const cookie = headers.getSetCookie().find(x=>x.startsWith('quds_voice='))?.split(';')[0];
  assert(cookie && typeof ticket.token === 'string','Voice ticket/cookie missing');
  const address = new URL('/api/voice/live',base); address.protocol = address.protocol === 'https:' ? 'wss:' : 'ws:';
  await new Promise((resolve,reject) => {
    const ws = new WebSocket(address,{origin,headers:{Cookie:cookie}});
    let asked = false, bytes = 0, links = 0, done = false;
    const timer = setTimeout(()=>finish(new Error('Voice session timed out; check provider, origin and quota')),75000);
    function finish(error) {
      if (done) return; done = true; clearTimeout(timer);
      if (ws.readyState === WebSocket.OPEN) { ws.send(JSON.stringify({type:'end'})); ws.close(); }
      else if (ws.readyState === WebSocket.CONNECTING) ws.terminate();
      if (error) reject(error); else resolve();
    }
    ws.on('open',()=>ws.send(JSON.stringify({token:ticket.token,voice:'Kore',lang:'ar',context:{},share:false})));
    ws.on('error',()=>finish(new Error('WebSocket could not connect')));
    ws.on('close',()=>finish(new Error('Voice session closed before a sourced response')));
    ws.on('message',(message,binary)=>{
      if (done) return;
      if (binary) { bytes += message.length; return; }
      let event; try { event = JSON.parse(message.toString()); } catch { return; }
      if (event.type === 'error') return finish(new Error('Voice relay error: '+sanitize(event.code)));
      if (event.type === 'sources' && asked) links += event.links?.length || 0;
      if (event.type === 'turn') {
        if (!asked) { asked = true; bytes = 0; ws.send(JSON.stringify({type:'text',text:'In English, look up Damascus Gate and tell me one historical fact with a source.'})); }
        else if (bytes > 0 && links > 0) finish();
        else finish(new Error('Response lacked audio or retrieved sources'));
      }
    });
  });
  report('Gemini Live voice relay','PASS','Received spoken audio and source links after a typed question; physical microphone/interruptions still require a phone test');
});

console.log('\nSummary: ' + outcome.map(x=>`${x.feature}=${x.status}`).join(' | '));
process.exitCode = outcome.some(x=>x.status === 'FAIL') ? 1 : outcome.some(x=>x.status !== 'PASS') ? 2 : 0;
