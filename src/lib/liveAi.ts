import { apiBase, requestJson } from './http'
import { categories, center } from './catalog'
import { defaults, distance, isWalkingPlace, planDay } from './planner'
import type { Category, DiscoveredPlace, HeritageResult, Journey, Lang, Local, Place, Plan, Point, Preferences, PriceResult, Trip, TripInput, TripRecommendation } from './types'

type Bilingual = { en?:string; ar?:string }
type Geo = { coordinates?:number[][] }
type Stop = { placeId:string; slug?:string; visitMinutesEstimate:number; costMinorEstimate:number|null }
type JourneyPreview = {
  orderedStops:Stop[]; estimatedTotalDurationMinutes:number; distanceMeters:number|null; geometry?:Geo
  routeSource?:string; recommendationSource?:string; recommendationReason?:string; warnings?:string[]
  recommendationWarnings?:string[]; budgetMinor:number
}
type Recommendation = {
  placeId:string; name:Bilingual; explanation:string; explanationAr?:string
  costMinorEstimate:number|null; unitCostMinorEstimate?:number|null; preferenceMatch?:TripRecommendation['preferenceMatch']
}
type TripPreview = { days:{day:number; date:string; theme:string; interests:string[]; journey:JourneyPreview}[]
  hotelRecommendation:Recommendation|null; restaurantRecommendations:{day:number; recommendation:Recommendation}[]
  budgetSummary:{estimatedAccommodationCostMinor:number|null; estimatedFoodCostMinor:number|null; estimatedAttractionCostMinor:number}
  plannerSource:string; warnings:string[]
}
type ScanContext = { language?:Lang; location?:Point; currentPlaceId?:string }

const labels = (en:string,ar:string = en):Local => [en,ar]
const localized = (value:Bilingual|string|undefined, fallback = ''):Local =>
  typeof value === 'string' ? labels(value) : labels(value?.en || value?.ar || fallback,value?.ar || value?.en || fallback)
const interests = (themes:Category[]) => [...new Set((themes.length ? themes : ['history','culture'] as Category[]).map(theme => theme === 'photo' ? 'photography' : theme === 'hotel' ? 'culture' : theme))]
const coords = ([latitude,longitude]:Point) => ({ latitude,longitude })
const find = (catalog:DiscoveredPlace[],id:string) => catalog.find(p => p.backendId === id || p.slug === id || p.id === id)
const money = (minor:number|null) => minor === null ? null : minor / 100

function tripRecommendation(record:Recommendation,catalog:DiscoveredPlace[]):TripRecommendation {
  const place = find(catalog,record.placeId)
  return {
    name:localized(record.name,place?.name[0]), placeId:place?.id,
    explanation:labels(record.explanation ?? '',record.explanationAr ?? record.explanation ?? ''),
    cost:money(record.costMinorEstimate), unitCost:money(record.unitCostMinorEstimate ?? null),
    preferenceMatch:record.preferenceMatch,
  }
}
function guestId() {
  const key = 'qudspath-planner-session'
  let id = sessionStorage.getItem(key)
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(key,id) }
  return id
}
function sourceLabel(source:string|undefined):Local {
  return source === 'ai' ? labels('AI-ranked itinerary using catalog places.','مسار رتّبه الذكاء الاصطناعي من الأماكن المدرجة.') :
    labels('Rules-based itinerary (AI not used).','مسار مبني على القواعد (لم يُستخدم الذكاء الاصطناعي).')
}
function fromPreview(data:JourneyPreview,catalog:DiscoveredPlace[],preferences:Preferences):Plan {
  const seen = new Set<string>()
  const stops = data.orderedStops.map(stop => {
    const place = find(catalog,stop.placeId) ?? (stop.slug ? find(catalog,stop.slug) : undefined)
    if (!place || !isWalkingPlace(place) || seen.has(place.id)) throw new Error('The planner returned an unavailable or duplicate walking stop. Refresh the catalog and retry.')
    seen.add(place.id)
    return { ...place,minutes:stop.visitMinutesEstimate,cost:money(stop.costMinorEstimate) }
  })
  const geometry:Point[] = (data.geometry?.coordinates ?? []).map(([lng,lat]):Point => [lat,lng])
  return {
    stops, minutes:data.estimatedTotalDurationMinutes, km:(data.distanceMeters ?? 0)/1000,
    cost:stops.reduce((sum,place) => sum+(place.cost ?? 0)*preferences.group,0),
    unknownCosts:stops.filter(place => place.cost === null).length,
    explanation:sourceLabel(data.recommendationSource), recommendationSource:data.recommendationSource === 'ai' ? 'ai':'rules',
    warnings:[...(data.warnings ?? []),...(data.recommendationWarnings ?? [])],
    geometry:geometry.length ? geometry : stops.map(place => place.point),
    routeKind:data.routeSource === 'openrouteservice' && geometry.length > 1 ? 'walking':'illustrative',
  }
}

export async function previewJourney(preferences:Preferences,alternate:boolean,catalog:Place[]):Promise<Plan> {
  // The alternate route button retains the deterministic nearby-first option.
  const fallback = () => ({ ...planDay(preferences,{alternate,catalog}),recommendationSource:'rules' as const })
  if (alternate) return fallback()
  const origin = preferences.startMode === 'landmark' ? find(catalog,preferences.startId)?.point : preferences.startPoint
  const end = preferences.endId ? find(catalog,preferences.endId) : undefined
  if (!origin || (preferences.endId && !end?.point)) throw new Error('Select an available starting point and destination.')
  if (distance(origin,center)>8) throw new Error('Choose a starting point within Jerusalem.')
  const eligible = catalog.filter(p => p.slug && !p.categories.includes('hotel') &&
    (!preferences.wheelchair || p.access === 'step-free') && (!preferences.family || p.family))
  if (!eligible.length) throw new Error('No available stops fit your preferences.')
  const {data} = await requestJson<{data:JourneyPreview}>('/journeys/preview','POST',{
    sessionId:guestId(), selectedDate:preferences.date, startLocation:find(catalog,preferences.startId)?.name[0] ?? 'Selected starting point',
    startCoordinates:coords(origin), ...(end?.point && {destinationCoordinates:coords(end.point)}),
    availableHours:preferences.minutes/60, budgetMinor:Math.floor(preferences.budget*100/preferences.group),
    currency:'ILS', preferredLanguage:preferences.language, interests:interests(preferences.interests),
    accessibilityRequirements:preferences.wheelchair ? ['wheelchair']:[], includeRestaurants:preferences.interests.includes('food') || preferences.rests,
    pace:preferences.pace, curatedPlaceSlugs:eligible.map(p => p.slug),
  },120000)
  const result = fromPreview(data,catalog,preferences)
  // The old server has no max-distance, group-size, rest or fixed-end-stop fields.
  // Keep the new UI's stricter constraints, including the required final stop.
  if (!result.stops.length || result.km > preferences.distance || result.cost > preferences.budget ||
      result.minutes+(preferences.rests && result.stops.length>1 ? 10:0)>preferences.minutes ||
      (end && result.stops.at(-1)?.id !== end.id)) {
    return {...fallback(), explanation:labels('Rules-based alternative: the server route did not fit all selected limits.','مسار بديل مبني على القواعد لأن مسار الخادم لم يطابق جميع الحدود.')}
  }
  return {...result,minutes:result.minutes+(preferences.rests && result.stops.length>1 ? 10:0)}
}

export async function previewTrip(input:TripInput,catalog:DiscoveredPlace[],language:Lang):Promise<Trip> {
  const {data} = await requestJson<{data:TripPreview}>('/trips/preview','POST',{
    sessionId:guestId(), arrivalDate:input.arrival, days:input.days, totalBudgetMinor:Math.round(input.budget*100),
    availableHoursPerDay:input.hours, mode:input.custom?'custom':'automatic',
    accommodationPreference:input.hotel, foodPreference:input.food,
    interests:interests(input.interests), customDays:input.custom?Array.from({length:input.days},(_,i)=>({day:i+1,interests:interests(input.themes[i]?[input.themes[i]]:input.interests)})):[],
    pace:'balanced', preferredLanguage:language, currency:'ILS', startLocation:'Jerusalem', startCoordinates:coords(center),
    allowedPlaceSlugs:catalog.filter(p=>isWalkingPlace(p) || (p.point && p.dataMode==='verified' && ['hotel','restaurant'].includes(p.kind ?? '') && distance(p.point,center)<=8)).flatMap(p=>p.slug?[p.slug]:[]),
  },120000)
  const used = new Set<string>()
  const days:Journey[] = data.days.map(day => {
    const preferences:Preferences = {...defaults(),startMode:'map',startPoint:center,date:day.date.slice(0,10),
      minutes:input.hours*60,budget:day.journey.budgetMinor/100,language,
      interests:Object.keys(categories).filter(theme=>day.interests.includes(theme === 'photo'?'photography':theme)) as Category[]}
    const plan = fromPreview(day.journey,catalog,preferences)
    for (const stop of plan.stops) {
      if (used.has(stop.id)) throw new Error('The server returned repeated attractions. Please retry.')
      used.add(stop.id)
    }
    return {id:crypto.randomUUID(),title:labels(day.theme),preferences,plan,status:'planned',visited:[],skipped:[]}
  })
  if (!days.some(day=>day.plan.stops.length)) throw new Error('No stops fit the trip. Try other interests or increase available time.')
  const hotel = data.hotelRecommendation ? tripRecommendation(data.hotelRecommendation,catalog) : null
  const dining = data.restaurantRecommendations.map(({day,recommendation})=>({day,recommendation:tripRecommendation(recommendation,catalog)}))
  return {id:crypto.randomUUID(),input,days,recommendations:{hotel,dining},plannerSource:data.plannerSource==='ai'?'ai':'rules',
    warnings:data.warnings,costs:{stay:input.days===1?0:money(data.budgetSummary.estimatedAccommodationCostMinor),
      dining:money(data.budgetSummary.estimatedFoodCostMinor),attractions:data.budgetSummary.estimatedAttractionCostMinor/100}}
}

async function upload<T>(path:string,file:File,fields:Record<string,string>={}):Promise<T> {
  const body = new FormData()
  body.append('image',file)
  Object.entries(fields).forEach(([key,value])=>body.append(key,value))
  let response:Response
  try { response = await fetch(apiBase+path,{method:'POST',body,credentials:'include',signal:AbortSignal.timeout(70000)}) }
  catch { throw new Error('Could not reach the vision service or the request timed out.') }
  const payload = await response.json()
  if (!response.ok) throw new Error(payload?.error?.message || 'Vision analysis failed.')
  return payload as T
}
type HeritageResponse = { data:{status:string; category:string; subject:Bilingual; explanation:Bilingual; heritageRelevance:Bilingual;
  confidence:number; visibleText:string[]; limitations:string[]; retakeHint:Bilingual} }
export async function scanHeritage(file:File,context:ScanContext={}):Promise<HeritageResult> {
  const fields:Record<string,string> = {preferredLanguage:context.language ?? 'en'}
  if (context.currentPlaceId) fields.currentPlaceId = context.currentPlaceId
  if (context.location) {fields.latitude=String(context.location[0]);fields.longitude=String(context.location[1])}
  const {data} = await upload<HeritageResponse>('/discovery/analyze',file,fields)
  const limitation = labels(data.limitations.join(' '),'قد يخطئ الذكاء الاصطناعي؛ تحقّق من التفاصيل محلياً. '+data.limitations.join(' '))
  return { status:data.status==='identified'?'identified':data.status==='unsupported'?'unsupported':'uncertain',
    related:[], limitation, confidence:data.confidence, subject:localized(data.subject), category:data.category,
    explanation:localized(data.explanation), significance:localized(data.heritageRelevance), visibleText:data.visibleText.join(' ') || undefined,
    retakeHint:localized(data.retakeHint) }
}
type PriceResponse = { recognition:{recognized:boolean; productName:string|null; brand:string|null; category:string; confidence:number;
  estimatedSize:{value:number|string|null;unit:string|null}; reason?:string}; pricing:{min:number;max:number;matchType:string;currency:string}|null;
  matchedProduct:{nameEn:string;nameAr:string;source?:string;lastVerified?:string;region?:string;confidence?:string}|null;
  message?:string; disclaimer:string }
export async function scanPrice(file:File):Promise<PriceResult> {
  const data = await upload<PriceResponse>('/vision/fair-price',file)
  const r = data.recognition
  if (!r.recognized || !data.pricing) return {status:'uncertain',limitation:labels(data.message || r.reason || 'No reliable price match.','لا تتوفر مطابقة سعر موثوقة. '+(data.message || r.reason || ''))}
  const p = data.pricing, m = data.matchedProduct
  if (!['ILS','NIS'].includes(p.currency) || !Number.isFinite(p.min) || !Number.isFinite(p.max) || p.min<0 || p.max<p.min) throw new Error('Invalid reference price returned.')
  return {status:'estimated', product:m?labels(m.nameEn,m.nameAr):labels(r.productName || r.category),category:labels(r.category),
    brand:r.brand ?? undefined,size:r.estimatedSize.value?labels([r.estimatedSize.value,r.estimatedSize.unit].filter(Boolean).join(' ')):undefined,
    confidence:r.confidence,range:[p.min,p.max],match:labels(p.matchType.replaceAll('_',' ')),source:labels(m?.source ?? 'Legacy QudsPath reference dataset'),
    date:m?.lastVerified ?? '',sourceUrl:m?.source,referenceConfidence:m?.confidence,limitation:labels(data.disclaimer+' '+(data.message ?? '')+(m?.region?' '+m.region:''),'السعر مرجعي وليس سعراً مضموناً في السوق. '+(m?.region ?? '')),
    phrases:[labels('How much does this cost?','كم سعر هذا؟'),labels('Could you offer a lower price, please?','هل يمكنك تخفيض السعر من فضلك؟')]}
}
