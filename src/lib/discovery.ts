import { ApiError, getJson, readList } from './http'
import type { Category, Community, DiscoveredPlace, EventItem, Local, Point, PublicGuide, TourismRecord, CatalogKind, SourceLink, PriceRange } from './types'

type Text = { en?:string | null; ar?:string | null } | string | null
interface BackendSource { title?: string; publisher?: string; url?: string; reference?: string }
interface BackendPlace {
  id:string; slug?:string; name?:Text; description?:Text; detailedDescription?:Text; imageUrl?:string | null
  location?:{ type:string; coordinates:unknown[] }; address?:Text; placeType?:string; category?:string; categories?:string[]
  interests?:string[]; features?:string[]; suitableFor?:string[]; mapVisibility?:boolean
  visitMinutes?:number; costMinor?:number | null; currency?:string | null; openingHours?:unknown; priceRange?:string | null
  websiteUrl?:string | null; bookingUrl?:string | null; accessibilityNotes?:Text; dataMode?:string
  stepFree?:boolean; wheelchairFriendly?:boolean; accessibilityStatus?:string
  content?:{ language:string; shortText?:string; detailedText?:string }[]; sources?:BackendSource[]
}
interface BackendEvent {
  id:string; titleEn?:string; titleAr?:string; descriptionEn?:string; descriptionAr?:string; startsAt?:string
  category?:string; communityId?:string | null; locationName?:string; address?:string; latitude?:number | null
  longitude?:number | null; coverImage?:string; ticketUrl?:string; organizerName?:string; placeId?:string
}
interface BackendCommunity {
  id:string; nameEn?:string; nameAr?:string; descriptionEn?:string; descriptionAr?:string
  locationName?:string; latitude?:number | null; longitude?:number | null; coverImage?:string; primaryGuideId?:string
}
interface BackendGuide {
  id:string; nameEn?:string; nameAr?:string; bioEn?:string; bioAr?:string; communityId?:string; community?: BackendCommunity
  isVerified?:boolean; profileImage?:string; languages?:string[]; expertise?:string[]
}

interface BackendTourism {
  id:string; name?:Text; description?:Text; category?:string; address?:Text; region?:Text; location?:{ latitude:unknown; longitude:unknown }
  imageUrl?:string; openingHours?:Text; priceRange?:Partial<PriceRange>; pricePerNight?:Partial<PriceRange>; sources?:string[]
  lastVerified?:string; confidence?:string; verified?:boolean; website?:string; phone?:string; unit?:string; size?:string
  cuisine?:string; products?:string[]; keywords?:string[]; stars?:number; amenities?:string[]; quality?:string
}

const aliases: Record<string,string> = {
  'damascus-gate-bab-al-amud':'gate', 'dome-of-the-rock':'dome', 'church-of-the-holy-sepulchre':'church',
  'al-aqsa-mosque-al-haram-al-sharif':'aqsa', 'via-dolorosa-jerusalem':'via', 'mount-of-olives-viewpoint':'lookout',
  'souq-al-qattanin-cotton-merchants-market':'market',
}
const localPhotos: Record<string,string> = { gate:'gate',dome:'dome',church:'church',aqsa:'aqsa',via:'market',lookout:'outlook' }
const themes: Record<string,Category> = {
  islamic:'islamic',christian:'christian',history:'history',landmark:'history',museum:'history',architecture:'architecture',
  culture:'culture',crafts:'culture',market:'markets',markets:'markets',restaurant:'food',food:'food',
  photography:'photo',viewpoint:'photo',hidden:'hidden',hotel:'hotel',
}

function clean(value:unknown) { return typeof value === 'string' ? value.trim() : '' }
function together(en:unknown, ar:unknown):Local {
  const english = clean(en), arabic = clean(ar)
  return [english || arabic,arabic || english]
}
function localized(value?:Text) {
  const result = typeof value === 'string' ? together(value,value) : together(value?.en,value?.ar)
  return result[0] ? result : undefined
}
export function safeUrl(value:unknown) {
  try {
    const url = new URL(clean(value))
    return ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
}
function mediaUrl(value:unknown) {
  const url = clean(value)
  return /^\/(?![\\/])[\w/.-]+$/.test(url) ? url : safeUrl(url)
}
function point(lat:unknown, lng:unknown):Point | null {
  return typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    typeof lng === 'number' && Number.isFinite(lng) && Math.abs(lng) <= 180 ? [lat,lng] : null
}
function number(value:unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}
function tokens(values?:string[]) { return Array.isArray(values) ? values.map(clean).filter(Boolean) : [] }
function openingHours(value:unknown) {
  if (!value || typeof value === 'string') return localized(value as string | null)
  if (typeof value !== 'object') return undefined
  const record = value as Record<string,unknown>
  const text = localized({ en:clean(record.en),ar:clean(record.ar) }) ??
    localized(clean(record.hours) || clean(record.text) || clean(record.schedule))
  if (text) return text
  const days = [['sun','الأحد'],['mon','الإثنين'],['tue','الثلاثاء'],['wed','الأربعاء'],['thu','الخميس'],['fri','الجمعة'],['sat','السبت']]
  const lines = days.flatMap(([day,ar]):Local[] => {
    const hours = record[day] as { open?:boolean; from?:string; to?:string } | undefined
    const en = day[0].toUpperCase() + day.slice(1)
    if (hours?.open === false) return [[en + ' closed',ar + ' مغلق']]
    return hours?.open && hours.from && hours.to ? [[en + ' ' + hours.from + '–' + hours.to,ar + ' ' + hours.from + '–' + hours.to]] : []
  })
  return lines.length ? [lines.map(line => line[0]).join(' · '),lines.map(line => line[1]).join(' · ')] as Local : undefined
}
function sourceLinks(rows:BackendSource[] = []):SourceLink[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap(record => {
    const url = safeUrl(record?.url)
    return url ? [{url, title:clean(record.title) || clean(record.publisher) || undefined, note:clean(record.reference) || undefined}] : []
  })
}
const unknownName: Local = ['Unnamed listing','عنصر بلا اسم']
const noText: Local = ['','']

function toPlace(record:BackendPlace):DiscoveredPlace {
  const slug = clean(record.slug)
  const id = aliases[slug] ?? (slug || record.id)
  const [lng,lat] = Array.isArray(record.location?.coordinates) && record.location.type === 'Point' ? record.location.coordinates : []
  const categories = [...new Set([...tokens(record.interests),...tokens(record.categories),clean(record.category),clean(record.placeType)]
    .flatMap(category => themes[category] ?? []))]
  const content = (language:string) => record.content?.find(item => item?.language === language)
  const summary = localized(record.description)
  const detail = localized(record.detailedDescription)
  const english = content('en')
  const arabic = content('ar')
  const image = localPhotos[id]
  return {
    id, backendId:record.id, slug, name:localized(record.name) ?? unknownName,
    intro:localized({en:english?.shortText || summary?.[0],ar:arabic?.shortText || summary?.[1]}) ?? noText,
    significance:localized({en:english?.detailedText || detail?.[0],ar:arabic?.detailedText || detail?.[1]}) ?? noText,
    neighborhood:localized(record.address) ?? noText, categories,
    point:point(lat,lng), mapVisible:record.mapVisibility !== false,
    photo:image ? '/photos/' + image + '.jpg' : mediaUrl(record.imageUrl) ?? '',
    minutes:number(record.visitMinutes), cost:record.currency === 'ILS' && number(record.costMinor) !== null ? Number(record.costMinor) / 100 : null,
    priceNote:clean(record.priceRange) || undefined, hours:openingHours(record.openingHours),
    access:record.accessibilityStatus === 'verified_not_accessible' ? 'uneven' : record.stepFree === true ? 'step-free' : 'unknown',
    accessibilityNotes:localized(record.accessibilityNotes),
    family:tokens(record.suitableFor).includes('families') || tokens(record.features).includes('families'),
    rest:record.placeType === 'restaurant',
    website:safeUrl(record.websiteUrl), booking:safeUrl(record.bookingUrl), sources:sourceLinks(record.sources),
    dataMode:record.dataMode === 'verified' || record.dataMode === 'demo' ? record.dataMode : undefined,
    kind:record.placeType,
  }
}

function toEvent(row:BackendEvent):EventItem {
  const starts = row.startsAt ? new Date(row.startsAt) : null
  const valid = starts && Number.isFinite(starts.getTime())
  return { id:row.id,title:localized({ en:row.titleEn,ar:row.titleAr }) ?? unknownName,
    description:localized({ en:row.descriptionEn,ar:row.descriptionAr }) ?? noText,
    date:valid ? new Intl.DateTimeFormat('sv-SE',{ timeZone:'Asia/Jerusalem', year:'numeric',month:'2-digit',day:'2-digit' }).format(starts) : '',
    time:valid ? new Intl.DateTimeFormat('en-GB',{ timeZone:'Asia/Jerusalem', hour:'2-digit',minute:'2-digit',hourCycle:'h23' }).format(starts) : '',
    category:clean(row.category),communityId:row.communityId ?? '',placeId:row.placeId ?? '',
    venue:clean(row.locationName),address:clean(row.address),organizer:clean(row.organizerName),
    point:point(row.latitude,row.longitude),photo:mediaUrl(row.coverImage),ticket:safeUrl(row.ticketUrl),
  }
}
function toCommunity(row:BackendCommunity):Community {
  return { id:row.id,name:localized({ en:row.nameEn,ar:row.nameAr }) ?? unknownName,
    description:localized({en:row.descriptionEn,ar:row.descriptionAr}) ?? noText,
    venue:clean(row.locationName),point:point(row.latitude,row.longitude),photo:mediaUrl(row.coverImage),guideId:row.primaryGuideId }
}
function toGuide(row:BackendGuide):PublicGuide {
  return { id:row.id,name:localized({en:row.nameEn,ar:row.nameAr}) ?? unknownName,
    description:localized({en:row.bioEn,ar:row.bioAr}) ?? noText,
    communityId:row.communityId,community:row.community ? toCommunity(row.community) : undefined,
    verified:row.isVerified,photo:mediaUrl(row.profileImage),languages:tokens(row.languages),expertise:tokens(row.expertise) }
}
function toTourism(row:BackendTourism):TourismRecord {
  const range = row.pricePerNight ?? row.priceRange
  const min = number(range?.min), max = number(range?.max), currency = clean(range?.currency)
  const price = currency && (min !== null || max !== null) && !(min !== null && max !== null && min > max)
    ? { min,max,currency,unit:clean(row.unit) || clean(range?.unit) || undefined } : undefined
  return {
    id:row.id,name:localized(row.name) ?? unknownName,description:localized(row.description) ?? noText, category:clean(row.category),
    place:localized(row.address) ?? localized(row.region),point:point(row.location?.latitude,row.location?.longitude),
    image:mediaUrl(row.imageUrl),hours:localized(row.openingHours),price,cuisine:clean(row.cuisine),
    sources:sourceLinks(tokens(row.sources).map(url => ({url}))),lastVerified:clean(row.lastVerified),
    confidence:clean(row.confidence),verified:row.verified,website:safeUrl(row.website),phone:clean(row.phone),
    stars:number(row.stars),details:[clean(row.size),clean(row.quality),...tokens(row.products),...tokens(row.amenities)].filter(Boolean),
    keywords:tokens(row.keywords),
  }
}

async function detail<T,R>(path:string, transform:(row:T)=>R):Promise<R | null> {
  try {
    const response = await getJson<{data:T}>(path)
    if (!response?.data) throw new ApiError(502)
    return transform(response.data)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export const discovery = {
  listPlaces:async () => (await readList<BackendPlace>('/places')).map(toPlace),
  place:(id:string) => detail('/places/' + encodeURIComponent(Object.keys(aliases).find(slug => aliases[slug] === id) ?? id),toPlace),
  listEvents:async () => (await readList<BackendEvent>('/events',true)).map(toEvent),
  event:(id:string) => detail('/events/' + encodeURIComponent(id),toEvent),
  listCommunities:async () => (await readList<BackendCommunity>('/communities',true)).map(toCommunity),
  listGuides:async () => (await readList<BackendGuide>('/guides',true)).map(toGuide),
  catalog:async (kind:CatalogKind) => (await readList<BackendTourism>('/catalog/' + kind,true)).map(toTourism),
}
