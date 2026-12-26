import { communities, demoPosts, events, places, stories } from './catalog'
import { makeTrip, planDay, revise } from './planner'
import type { AdminRecord, AssistantReply, Change, Community, EventItem, HeritageResult, Journey, Lang, Place, Plan, Point, Post, Preferences, PriceResult, Profile, Revision, ScanInput, Story, TourDraft, Trip, TripInput, VoiceContext, VoiceSession } from './types'

interface Library { journeys: Journey[]; trips: Trip[] }
interface Passport { places: string[]; journeys: string[]; walking: number }
interface Credentials { email: string; password: string; name?: string }
type Session = { profile: Profile; demo: boolean } | null
type FeedPage = { posts: Post[]; next: number | null }
export interface Services {
  auth: { session: () => Promise<Session>; signIn: (input: Credentials) => Promise<Session>; register: (input: Credentials) => Promise<Session>; demo: (role: Profile['role']) => Promise<Session>; update: (profile: Profile) => Promise<Session>; logout: () => Promise<void> }
  places: { list: () => Promise<Place[]>; saved: () => Promise<string[]>; save: (id: string, saved: boolean) => Promise<string[]> }
  journeys: { list: () => Promise<Library>; save: (journey: Journey) => Promise<Journey> }
  trips: { plan: (input: TripInput) => Promise<Trip>; save: (trip: Trip) => Promise<Trip> }
  routes: { walking: (points: Point[]) => Promise<{ geometry: Point[]; km: number; minutes: number } | null> }
  ai: { plan: (preferences: Preferences, alternate?: boolean) => Promise<Plan>; revise: (journey: Journey, change: Change) => Promise<Revision>; answer: (text: string, context: VoiceContext) => Promise<AssistantReply> }
  vision: { analyze: (input: ScanInput) => Promise<HeritageResult> }
  pricing: { analyze: (input: ScanInput) => Promise<PriceResult> }
  voice: { connect: (context: VoiceContext, language: Lang) => Promise<VoiceSession>; disconnect: (id: string) => Promise<void> }
  translation: { translate: (text: string, from: Lang, to: Lang) => Promise<string> }
  passport: { list: () => Promise<Passport> }
  feed: { list: (page: number, owner?: string) => Promise<FeedPage>; publish: (post: Post) => Promise<Post>; remove: (id: string) => Promise<void> }
  events: { list: () => Promise<EventItem[]>; rsvp: (id: string, attending: boolean) => Promise<string[]>; saved: () => Promise<string[]> }
  communities: { list: () => Promise<Community[]> }
  stories: { list: () => Promise<Story[]> }
  guides: { list: () => Promise<TourDraft[]>; save: (tour: TourDraft) => Promise<TourDraft>; remove: (id: string) => Promise<void> }
  admin: { list: (collection: string) => Promise<AdminRecord[]>; save: (collection: string, record: AdminRecord) => Promise<AdminRecord> }
}
const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
export const demo = !base
const delay = (ms = 240) => new Promise<void>(resolve => window.setTimeout(resolve,ms))

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData
  const res = await fetch(base + path, { method, credentials:'include', signal:AbortSignal.timeout(18000),
    headers:body && !form ? { 'Content-Type':'application/json' } : undefined,
    body:body === undefined ? undefined : form ? body : JSON.stringify(body) })
  if (!res.ok) throw new Error(res.status === 401 ? 'Please sign in to continue.' : 'The service could not complete this request (' + res.status + ').')
  return res.status === 204 ? undefined as T : res.json() as Promise<T>
}

function local<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem('qudspath-' + key) ?? 'null') as T ?? fallback }
  catch { return fallback }
}
function write<T>(key: string, data: T): T {
  try { localStorage.setItem('qudspath-' + key, JSON.stringify(data)); return data }
  catch { throw new Error('Browser storage is unavailable or full. Try a smaller image or free some space.') }
}
function upsert<T extends {id:string}>(items: T[], item: T): T[] {
  return items.some(existing => existing.id === item.id) ? items.map(existing => existing.id === item.id ? item : existing) : [item,...items]
}
function toggle(items: string[], id: string, enabled: boolean) {
  return enabled ? Array.from(new Set([...items,id])) : items.filter(item => item !== id)
}
const session = () => local<Session>('session',null)
const userKey = (key: string) => (session()?.profile.id ?? 'guest') + '-' + key
const heritageLimitation = ['This is a labeled sample. Uploaded photographs need the connected recognition service.', 'هذه عينة توضيحية. تحليل الصور المرفوعة يتطلب توصيل خدمة التعرّف.'] as const
const priceLimitation = ['This sample range illustrates how comparisons work. It cannot establish a current market price.', 'هذا النطاق التجريبي يوضح طريقة المقارنة ولا يحدد سعر السوق الحالي.'] as const
const requireRole = (role: Profile['role']) => { if (session()?.profile.role !== role) throw new Error('Switch to the matching demo role to continue.') }

export const phrases: { group:string; en:string; ar:string }[] = [
  { group:'directions', en:'How do I get to Damascus Gate?', ar:'كيف أصل إلى باب العامود؟' },
  { group:'directions', en:'Where is the nearest bus stop?', ar:'أين أقرب موقف للحافلات؟' },
  { group:'shopping', en:'How much does this cost?', ar:'كم سعر هذا؟' },
  { group:'shopping', en:'Could you offer a lower price, please?', ar:'هل يمكنك تخفيض السعر من فضلك؟' },
  { group:'dining', en:'Could I see the menu, please?', ar:'هل يمكنني رؤية قائمة الطعام من فضلك؟' },
  { group:'dining', en:'Do you have vegetarian food?', ar:'هل لديكم طعام نباتي؟' },
  { group:'help', en:'Could you help me, please?', ar:'هل يمكنك مساعدتي من فضلك؟' },
  { group:'help', en:'Thank you very much.', ar:'شكراً جزيلاً.' },
]
export const phraseGroups = { directions:['Directions','الاتجاهات'], shopping:['Shopping','التسوق'], dining:['Dining','المطاعم'], help:['Help','المساعدة'] } as const

function sampleSession(role: Profile['role'], name?: string, email?: string): Session {
  return write('session',{ profile:{ id:email ? 'tourist-' + email.toLowerCase() : 'demo-' + role,
    name:name || { tourist:'Demo Traveler',guide:'Demo Guide',admin:'Demo Administrator' }[role],
    email:email ?? role + '@demo.qudspath.local', language:'en', role }, demo:true })
}
function scanForm(input: ScanInput) {
  const form = new FormData()
  if (input.file) form.set('image',input.file)
  if (input.sample) form.set('sample',input.sample)
  return form
}

const localApi: Services = {
  auth:{
    session:async () => session(),
    signIn:async input => { const account = local<Profile | null>('account-' + input.email.toLowerCase(),null); if (!account) throw new Error('Create a local demo profile first or use a demo role.'); return write('session',{ profile:account, demo:true }) },
    register:async input => {
      if (local('account-' + input.email.toLowerCase(),null)) throw new Error('A local profile already uses this email.')
      const result = sampleSession('tourist',input.name,input.email)
      if (result) write('account-' + input.email.toLowerCase(),result.profile)
      return result
    },
    demo:async role => sampleSession(role),
    update:async profile => {
      if (session()?.profile.id !== profile.id) throw new Error('The profile is unavailable.')
      if (profile.id.startsWith('tourist-')) write('account-' + profile.email.toLowerCase(),profile)
      return write('session',{ profile,demo:true })
    },
    logout:async () => { write('session',null) },
  },
  places:{
    list:async () => places,
    saved:async () => local(userKey('saved-places'),[]),
    save:async (id,saved) => write(userKey('saved-places'),toggle(local(userKey('saved-places'),[]),id,saved)),
  },
  journeys:{
    list:async () => { await delay(120); return { journeys:local(userKey('journeys'),[]), trips:local(userKey('trips'),[]) } },
    save:async journey => { const key = userKey('journeys'); write(key,upsert(local<Journey[]>(key,[]),journey)); return journey },
  },
  trips:{
    plan:async input => { await delay(380); return makeTrip(input) },
    save:async trip => { const key = userKey('trips'); write(key,upsert(local<Trip[]>(key,[]),trip)); return trip },
  },
  routes:{ walking:async () => null },
  ai:{
    plan:async (preferences,alternate) => { await delay(420); return planDay(preferences,{ alternate }) },
    revise:async (journey,change) => { await delay(360); return revise(journey,change) },
    answer:async (text,context) => {
      await delay(300)
      if (/short|less walking|أقصر|اختصر|مشي أقل/i.test(text)) return context.journeyId
        ? { message:['Review a shorter route before applying it.','راجع المسار الأقصر قبل اعتماده.'], change:{ kind:/less walking|مشي أقل/i.test(text) ? 'lessWalking' : 'shorter' } }
        : { message:['Start a journey first to adjust its route.','ابدأ رحلة أولاً لتعديل مسارها.'] }
      const place = places.find(item => item.id === (context.placeId || context.stopId))
      if (place && /landmark|معلم|tell|أخبر/.test(text.toLowerCase())) return { message:place.significance }
      if (/next|التالي/i.test(text) && place) return { message:place.name }
      return { message:['Try asking for a shorter route, or use the available travel tools below. This demo handles a small set of requests.', 'جرّب طلب مسار أقصر أو استخدم أدوات السفر أدناه. تدعم النسخة التجريبية مجموعة محدودة من الطلبات.'] }
    },
  },
  vision:{ analyze:async input => {
    await delay(420)
    if (input.sample === 'landmark') return { status:'identified', placeId:'dome', related:['aqsa','lookout'], limitation:[...heritageLimitation] }
    return { status:input.sample === 'uncertain' ? 'uncertain' : 'unsupported', limitation:[...heritageLimitation] }
  } },
  pricing:{ analyze:async input => {
    await delay(390)
    if (input.sample === 'product') return { status:'estimated', product:['Olive wood camel carving','منحوتة جمل من خشب الزيتون'], category:['Handicrafts','حرف يدوية'],
      range:[25,55], match:['Illustrative category range','نطاق تجريبي للفئة'], source:['QudsPath sample catalog','كتالوج قدس باث التجريبي'],
      date:'2026-12-01', limitation:[...priceLimitation], phrases:[['How much does this cost?','كم سعر هذا؟'],['Could you offer a lower price, please?','هل يمكنك تخفيض السعر من فضلك؟']] }
    return { status:input.sample === 'uncertain' ? 'uncertain' : 'unsupported', limitation:[...priceLimitation] }
  } },
  voice:{ connect:async () => { await delay(); throw new Error('Live voice is unavailable in the demo. Use text chat to try route changes.') }, disconnect:async () => {} },
  translation:{ translate:async (text,from,to) => {
    await delay()
    const normalize = (value: string) => value.trim().toLowerCase().replace(/[.!?؟]+$/,'')
    const match = phrases.find(phrase => normalize(phrase[from]) === normalize(text))
    if (!match) throw new Error('Free-form translation requires the connected service. Try a phrase below.')
    return match[to]
  } },
  passport:{ list:async () => {
    const journeys = local<Journey[]>(userKey('journeys'),[])
    const completed = journeys.filter(journey => journey.status === 'completed' || journey.completedAt)
    return { places:[...new Set(journeys.flatMap(journey => journey.visited))], journeys:completed.map(journey => journey.id),
      walking:Math.round(completed.reduce((total,journey) => total + (journey.estimatedWalkedKm ?? journey.plan.km),0)*10)/10 }
  } },
  feed:{
    list:async (page,owner) => {
      await delay()
      const posts = [...local<Post[]>('posts',[]),...demoPosts].filter(post => !owner || owner === post.owner)
      return { posts:posts.slice(page*2,(page+1)*2), next:(page+1)*2 < posts.length ? page+1 : null }
    },
    publish:async post => {
      const profile = session()?.profile
      if (!profile) throw new Error('Sign in to publish a photo.')
      const authenticated = { ...post, owner:profile.id, author:profile.name }
      write('posts',upsert(local<Post[]>('posts',[]),authenticated))
      return authenticated
    },
    remove:async id => { const owner = session()?.profile.id; write('posts',local<Post[]>('posts',[]).filter(post => post.id !== id || post.owner !== owner)) },
  },
  events:{ list:async () => events, saved:async () => local(userKey('events'),[]), rsvp:async (id,attending) => write(userKey('events'),toggle(local(userKey('events'),[]),id,attending)) },
  communities:{ list:async () => communities },
  stories:{ list:async () => stories },
  guides:{
    list:async () => { requireRole('guide'); return local(userKey('tours'),[]) },
    save:async tour => { requireRole('guide'); write(userKey('tours'),upsert(local<TourDraft[]>(userKey('tours'),[]),tour)); return tour },
    remove:async id => { requireRole('guide'); write(userKey('tours'),local<TourDraft[]>(userKey('tours'),[]).filter(tour => tour.id !== id || tour.status !== 'draft')) },
  },
  admin:{
    list:async collection => {
      requireRole('admin')
      const source = collection === 'Places' || collection === 'Landmarks' ? places.filter(place => !place.categories.includes('food') && !place.categories.includes('hotel'))
        : collection === 'Hotels & restaurants' ? places.filter(place => place.categories.includes('food') || place.categories.includes('hotel'))
        : collection === 'Events' ? events : collection === 'Communities' ? communities : collection === 'Media' ? stories : []
      const seed = source.map(item => ({ id:item.id, title:('name' in item ? item.name : item.title)[0], notes:'Demo catalog entry', state:'published' as const }))
      return local('admin-' + collection,seed)
    },
    save:async (collection,record) => { requireRole('admin'); const records = await localApi.admin.list(collection); write('admin-' + collection,upsert(records,record)); return record },
  },
}

const remoteApi: Services = {
  auth:{
    session:() => request('/auth/session'), signIn:input => request('/auth/login','POST',input), register:input => request('/auth/register','POST',input),
    demo:async () => { throw new Error('Demo accounts are only available with the demo adapter.') },
    update:profile => request('/auth/profile','PATCH',profile), logout:() => request('/auth/logout','POST'),
  },
  places:{ list:() => request('/places'), saved:() => request('/places/saved'), save:(id,saved) => request('/places/saved','PUT',{ id,saved }) },
  journeys:{ list:() => request('/journeys'), save:journey => request('/journeys/' + encodeURIComponent(journey.id),'PUT',journey) },
  trips:{ plan:input => request('/trips/plan','POST',input), save:trip => request('/trips/' + encodeURIComponent(trip.id),'PUT',trip) },
  routes:{ walking:points => request('/routes/walking','POST',{ points }) },
  ai:{
    plan:(preferences,alternate) => request('/ai/plan','POST',{ preferences,alternate }),
    revise:(journey,change) => request('/ai/replan','POST',{ journey,change }),
    answer:(text,context) => request('/ai/chat','POST',{ text,context }),
  },
  vision:{ analyze:input => request('/ai/vision','POST',scanForm(input)) },
  pricing:{ analyze:input => request('/ai/pricing','POST',scanForm(input)) },
  voice:{ connect:(context,language) => request('/voice/session','POST',{ context,language }), disconnect:id => request('/voice/session/' + encodeURIComponent(id),'DELETE') },
  translation:{ translate:(text,from,to) => request('/translation','POST',{ text,from,to }) },
  passport:{ list:() => request('/passport') },
  feed:{
    list:(page,owner) => request('/feed?' + new URLSearchParams({ page:String(page), ...(owner ? { owner } : {}) })),
    publish:post => request('/feed','POST',post), remove:id => request('/feed/' + encodeURIComponent(id),'DELETE'),
  },
  events:{ list:() => request('/events'), saved:() => request('/events/saved'), rsvp:(id,attending) => request('/events/rsvp','PUT',{ id,attending }) },
  communities:{ list:() => request('/communities') }, stories:{ list:() => request('/stories') },
  guides:{ list:() => request('/guide/tours'), save:tour => request('/guide/tours/' + encodeURIComponent(tour.id),'PUT',tour), remove:id => request('/guide/tours/' + encodeURIComponent(id),'DELETE') },
  admin:{ list:collection => request('/admin/' + encodeURIComponent(collection)), save:(collection,record) => request('/admin/' + encodeURIComponent(collection) + '/' + encodeURIComponent(record.id),'PUT',record) },
}
export const api = demo ? localApi : remoteApi
