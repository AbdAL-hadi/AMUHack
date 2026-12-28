import { useCallback,useState } from 'react'
import { Link,useNavigate,useParams,useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, List, Map, MapPin, Navigation, Search, Sparkles, Plus } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import { api,demo } from '../lib/api'
import { categories } from '../lib/catalog'
import { liveDiscovery } from '../lib/http'
import { useAction,useApp,useLocationFix,useResource,useWalkingRoute } from '../lib/state'
import { isWalkingPlace,makePlan } from '../lib/planner'
import type { Category,DiscoveredPlace,EventItem,Place } from '../lib/types'
import { AudioPlayer,BottomSheet,DemoTag,EmptyState,ErrorState,LoadingState,PageHeading,PlaceCard,SourceLinks } from '../components/ui'
import MapView from '../components/MapView'
import NationalExplore from './NationalExplore'
import { accessLabel } from './JourneyBuilder'

export function AddPlace({ place,onClose }: { place:Place; onClose:()=>void }) {
  const app = useApp()
  const { t } = useLanguage()
  const action = useAction()
  const [chosen,setChosen] = useState('')
  const journeys = app.journeys.filter(journey => ['active','planned'].includes(journey.status) && !journey.plan.stops.some(stop => stop.id === place.id))
  const journey = journeys.find(item => item.id === chosen)
  return <BottomSheet title={t('Add to a journey','أضف إلى رحلة')} onClose={onClose}>
    <div className="stack"><p>{t(place.name)}</p>{action.error && <ErrorState message={action.error}/>}
      {journeys.length > 0 && <><label>{t('Existing journey','رحلة موجودة')}<select value={chosen} onChange={event => setChosen(event.target.value)}><option value="">{t('Choose a journey','اختر رحلة')}</option>{journeys.map(item => <option key={item.id} value={item.id}>{t(item.title)}</option>)}</select></label>
      <button className="button primary" disabled={!journey || action.busy} onClick={() => {
        if (!journey) return
        const current = [...journey.plan.stops]
        current.splice(journey.preferences.endId && current.at(-1)?.id === journey.preferences.endId ? current.length-1 : current.length,0,place)
        const plan = makePlan(current,journey.preferences,journey.plan.explanation,journey.plan.geometry[0])
        if (journey.preferences.wheelchair && place.access !== 'step-free') { action.setError(t('This place has no confirmed step-free access in the catalog.','المكان غير مؤكد الوصول دون درجات.')); return }
        void action.run(() => app.saveJourney({ ...journey,plan }),() => { app.notify(t('Place added','أُضيف المكان')); onClose() })
      }}>{t('Add selected place','أضف المكان المحدد')}</button></>}
      <Link className="button outline" to={'/journeys/new?from=' + place.id}>{t('Create a journey from here','أنشئ رحلة من هنا')}</Link>
    </div>
  </BottomSheet>
}

function JerusalemExplore({ mapOnly = false }: { mapOnly?:boolean }) {
  const { t } = useLanguage()
  const app = useApp()
  const gps = useLocationFix()
  const [query,setQuery] = useSearchParams()
  const [search,setSearch] = useState('')
  const [view,setView] = useState<'list'|'map'>(mapOnly ? 'map':'list')
  const [category,setCategory] = useState(query.get('category') ?? '')
  const [accessible,setAccessible] = useState(false)
  const [family,setFamily] = useState(false)
  const [saved,setSaved] = useState(false)
  const [selected,setSelected] = useState<DiscoveredPlace>()
  const [selectedEvent,setSelectedEvent] = useState<EventItem>()
  const [add,setAdd] = useState<Place>()
  const [eventView,setEventView] = useState(false)
  const loadEvents = useCallback(() => eventView ? api.events.list() : Promise.resolve([]),[eventView])
  const events = useResource(loadEvents)
  const focusId = query.get('place')
  const focused = app.places.find(place => place.id === focusId || place.slug === focusId || place.backendId === focusId)
  const journey = app.journeys.find(item => item.id === query.get('journey'))
  const current = selected ?? focused
  const searchValue = search.trim().toLowerCase()
  const filter = (place:DiscoveredPlace) => (!category || place.categories.includes(category as Category))
    && (!accessible || place.access === 'step-free') && (!family || place.family) && (!saved || app.saved.includes(place.id))
    && (!searchValue || place.name.some(name => name.toLowerCase().includes(searchValue)))
  const places = journey ? journey.plan.stops.filter(filter) : app.places.filter(filter)
  const mapped = places.filter(place => place.point && place.mapVisible !== false)
  const mappedEvents = events.value?.filter(event => event.point) ?? []
  const venues = mapped.filter(place => events.value?.some(event => event.placeId === place.id))
  const featured = app.places.find(place => place.id === 'dome')
  const navHere = query.get('navigate') === '1'
  const userLocation = gps.point ?? app.location
  const routePoints = eventView ? [] : journey?.plan.geometry ?? (navHere && userLocation && current && isWalkingPlace(current) ? [userLocation,current.point] : [])
  const routing = useWalkingRoute(routePoints,journey?.plan.routeKind === 'walking')
  const route = routing.value?.geometry ?? routePoints
  return <div className="container page stack">
    <PageHeading title={mapOnly ? ['Jerusalem map','خريطة القدس'] : ['Explore Jerusalem','استكشف القدس']}
      description={mapOnly ? ['Find places, explore the Old City and view your journey.','اعثر على الأماكن واستكشف البلدة القديمة واعرض رحلتك.'] : ['Find landmarks, local food and the streets in between.','اعثر على المعالم والطعام المحلي والأزقة التي تجمعها.']} action={demo && !liveDiscovery && <DemoTag/>}/>
    {!mapOnly && <Link className="text-link" to="/catalog">{t('Browse the Palestine tourism catalog','تصفّح دليل السياحة في فلسطين')}</Link>}
    {!mapOnly && featured && !searchValue && !category && <Link to={'/places/' + featured.id} className="feature-banner" style={{ backgroundImage:'url(' + featured.photo + ')' }}>
      <span>{t('Featured landmark','معلم مميّز')}</span><h2>{t(featured.name)}</h2></Link>}
    <section className="filter-bar">
      <label className="search"><Search size={19}/><input type="search" placeholder={t('Search places by name','ابحث عن مكان بالاسم')} value={search} onChange={event => setSearch(event.target.value)} aria-label={t('Search places','البحث عن أماكن')}/></label>
      <label><span className="sr-only">{t('Category','الفئة')}</span><select value={category} onChange={event => {
        const value = event.target.value; setCategory(value); setQuery(previous => { const next = new URLSearchParams(previous); if (value) next.set('category',value); else next.delete('category'); return next })
      }}><option value="">{t('All categories','جميع الفئات')}</option>{Object.entries(categories).map(([key,label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>
      {!mapOnly && <button className="button outline" onClick={() => setView(view === 'map' ? 'list':'map')}>{view === 'map' ? <List size={17}/> : <Map size={17}/>} {view === 'map' ? t('List view','عرض القائمة') : t('Map view','عرض الخريطة')}</button>}
    </section>
    <div className="chips">{([[accessible,setAccessible,'Step-free','دون درجات'],[family,setFamily,'Family-friendly','مناسب للعائلات'],[saved,setSaved,'Saved places','الأماكن المحفوظة'],...(mapOnly ? [[eventView,setEventView,'Event venues','مواقع الفعاليات'] as const] : [])] as const).map(([value,setter,en,ar]) =>
      <button className={'chip ' + (value ? 'selected':'')} aria-pressed={value} onClick={() => setter(!value)} key={en}>{t(en,ar)}</button>)}
      {mapOnly && <Link className="chip" to="/events">{t('Cultural events','الفعاليات الثقافية')}</Link>}
      {mapOnly && app.active && !journey && <Link className="chip" to={'/map?journey=' + app.active.id}>{t('Show active journey','عرض الرحلة الجارية')}</Link>}
    </div>
    {app.catalogLoading ? <LoadingState/> : app.catalogError ? <ErrorState message={app.catalogError} retry={app.reloadCatalog}/> :
      view === 'map' ? <><MapView places={eventView ? venues : mapped} events={eventView ? mappedEvents : []} onEventSelect={setSelectedEvent}
        route={route} user={userLocation} selected={current?.id}
        onSelect={place => { setSelected(place); setSelectedEvent(undefined) }}
        onLocate={gps.locate} numbered={!!journey} illustrative={journey ? journey.plan.routeKind === 'illustrative' && !routing.value : !routing.value} height={470}/>
        {gps.status === 'denied' && <p className="notice">{t('Location permission was denied.','رُفض إذن تحديد الموقع.')}</p>}
        {gps.status === 'unavailable' && <p className="notice">{t('Your location is unavailable.','موقعك غير متاح.')}</p>}
        {navHere && <p className="notice">{routing.value ? t('Walking route supplied by the routing service.','مسار مشي من خدمة التوجيه.') : t('Walking directions unavailable. Recenter to show your position if GPS is available.','إرشادات المشي غير متاحة. وسّط الخريطة لإظهار موقعك إن توفر GPS.')}</p>}
        {eventView && events.error && <ErrorState message={events.error} retry={events.retry}/>}
        {eventView && selectedEvent && <div className="panel stack"><h3>{t(selectedEvent.title)}</h3>{selectedEvent.venue && <p>{selectedEvent.venue}</p>}
          <Link className="button outline" to={'/events/' + selectedEvent.id}>{t('Event details','تفاصيل الفعالية')}</Link></div>}
        {current && (!eventView || !selectedEvent && venues.some(venue => venue.id === current.id)) && <div className="panel row wrap"><div><h3>{t(current.name)}</h3><p>{t(current.intro)}</p>
          {eventView && events.value?.filter(event => event.placeId === current.id).map(event => <Link className="text-link" key={event.id} to={'/events/' + event.id}>{t(event.title)}</Link>)}
        </div><div className="actions"><Link className="button primary" to={'/places/' + current.id}>{t('Place details','تفاصيل المكان')}</Link>{isWalkingPlace(current) && !current.categories.includes('hotel') && <button className="button outline" onClick={() => setAdd(current)}><Plus size={17}/>{t('Add to journey','أضف إلى رحلة')}</button>}</div></div>}
        {eventView ? events.loading ? <LoadingState/> : !events.error && !mappedEvents.length && !venues.length && <EmptyState title={['No event venues with coordinates','لا توجد مواقع فعاليات بإحداثيات']}/> :
          !mapped.length && <EmptyState title={['No map locations match your filters','لا توجد مواقع على الخريطة تطابق عوامل التصفية']}/>}</> :
      places.length ? <div className="card-grid">{places.map(place => <PlaceCard key={place.id} place={place}/>)}</div> : <EmptyState title={['No places match your filters','لا توجد أماكن تطابق عوامل التصفية']}/>}
    {add && <AddPlace place={add} onClose={() => setAdd(undefined)}/>}
  </div>
}

export function PlaceDetails() {
  const { id } = useParams()
  const { t,lang } = useLanguage()
  const app = useApp()
  const navigate = useNavigate()
  const action = useAction()
  const [add,setAdd] = useState(false)
  const stories = useResource(api.stories.list)
  const load = useCallback(() => id ? api.places.detail(id) : Promise.resolve(null),[id])
  const detail = useResource(load)
  const place = detail.value
  if (detail.loading) return <LoadingState/>
  if (detail.error) return <div className="container page"><ErrorState message={detail.error} retry={detail.retry}/></div>
  if (!place) return <div className="container page"><EmptyState title={['This place is unavailable','هذا المكان غير متاح']}><Link to="/explore">{t('Explore places','استكشف الأماكن')}</Link></EmptyState></div>
  const walkable = isWalkingPlace(place) && !place.categories.includes('hotel')
  const sources = place.sources?.length ? place.sources : place.source ? [{url:place.source,title:'UNESCO'}] : []
  return <>
    <section className="place-hero" style={place.photo ? { backgroundImage:'url("' + place.photo + '")' } : undefined}><div className="container">
      <Link className="back-link" to="/explore"><ArrowLeft size={17} className="directional"/>{t('Explore','استكشف')}</Link>
      {t(place.neighborhood) && <span className="hero-kicker"><MapPin size={16}/>{t(place.neighborhood)}</span>}<h1>{t(place.name)}</h1>
      <p lang={lang === 'en' ? 'ar':'en'}>{place.name[lang === 'en' ? 1 : 0]}</p></div></section>
    <div className="container page stack">
      <div className="actions">{walkable && <button className="button primary" onClick={() => setAdd(true)}><Plus size={18}/>{t('Add to journey','أضف إلى رحلة')}</button>}
        {place.point && place.mapVisible !== false && <button className="button outline" onClick={() => navigate('/map?' + new URLSearchParams({ place:place.id,...(walkable ? { navigate:'1' } : {}) }))}><Navigation size={18}/>{walkable ? t('Navigate here','انتقل إلى هنا') : t('View on map','عرض على الخريطة')}</button>}
        <button className="button outline" onClick={() => app.setAssistant({ placeId:place.id })}><Sparkles size={18}/>{t('Ask AI about this place','اسأل المساعد عن هذا المكان')}</button>
        <button className="button outline" disabled={action.busy} aria-pressed={app.saved.includes(place.id)} onClick={() => void action.run(() => app.savePlace(place.id))}><Bookmark size={17}/>{app.saved.includes(place.id) ? t('Saved','محفوظ') : t('Save place','احفظ المكان')}</button></div>
      {action.error && <ErrorState message={action.error}/>}
      {place.dataMode && <p className="notice">{place.dataMode === 'demo' ? t('Demo listing','مكان تجريبي') : t('Verified dataset entry','سجل من مجموعة بيانات موثقة')}</p>}
      <div className="split-layout">
        <article className="panel stack"><h2>{t('About this place','عن المكان')}</h2>
          {t(place.intro) && <p>{t(place.intro)}</p>}
          {t(place.significance) && <><h3>{t('More about this place','المزيد عن المكان')}</h3><p>{t(place.significance)}</p></>}
          {(t(place.intro) || t(place.significance)) && <AudioPlayer text={t(place.intro) + ' ' + t(place.significance)}/>}
          {(place.video || stories.value?.some(story => story.placeId === place.id && story.media && story.kind !== 'audio')) && <>
            <h3>{t('Video story','حكاية مصوّرة')}</h3>
            <video controls preload="none" poster={place.photo} src={place.video ?? stories.value?.find(story => story.placeId === place.id && story.media && story.kind !== 'audio')?.media} aria-label={t('Video story','حكاية مصوّرة')}/>
          </>}
          <SourceLinks sources={sources}/>
        </article>
        <aside className="stack"><section className="panel stack"><h2>{t('Visit information','معلومات الزيارة')}</h2>
          <p><strong>{t('Opening hours','ساعات العمل')}</strong><br/>{place.hours ? t(place.hours) : t('Unverified. Check with the site before visiting.','غير مؤكدة. تحقّق من الموقع قبل الزيارة.')}</p>
          <p><strong>{t('Estimated visit','مدة الزيارة التقديرية')}</strong><br/>{place.minutes === null ? t('Unknown','غير معروفة') : place.minutes + ' ' + t('minutes','دقيقة')}</p>
          <p><strong>{t('Listed price','السعر المدرج')}</strong><br/>{place.cost === null ? place.priceNote || t('Unknown','غير معروف') : place.cost + ' ' + t('NIS','شيكل')}</p>
          <p><strong>{t('Accessibility','إمكانية الوصول')}</strong><br/>{t(accessLabel(place))}{place.accessibilityNotes && <><br/>{t(place.accessibilityNotes)}</>}</p>
          {place.website && <a className="text-link" href={place.website} target="_blank" rel="noreferrer">{t('Website','الموقع الإلكتروني')}</a>}
          {place.booking && <a className="text-link" href={place.booking} target="_blank" rel="noreferrer">{t('Booking information','معلومات الحجز')}</a>}
          </section>
          {place.point && place.mapVisible !== false ? <MapView places={[place]} height={260}/> : <p className="notice">{t('Map coordinates are unavailable.','إحداثيات الخريطة غير متاحة.')}</p>}
        </aside>
      </div>
    </div>
    {add && walkable && <AddPlace place={place} onClose={() => setAdd(false)}/>}
  </>
}

export default function Explore({mapOnly=false}:{mapOnly?:boolean}) {
  const {t}=useLanguage()
  const [query]=useSearchParams()
  const local= query.get('scope')==='jerusalem' || ['place','journey','navigate','category'].some(key=>query.has(key))
  const path=mapOnly?'/map':'/explore'
  return <>
    <div className="container national-scope" aria-label={t('Explore scope','نطاق الاستكشاف')}>
      <Link className={'chip '+(!local?'selected':'')} to={path} aria-current={!local?'page':undefined}>{t('All Palestine','كل فلسطين')}</Link>
      <Link className={'chip '+(local?'selected':'')} to={path+'?scope=jerusalem'} aria-current={local?'page':undefined}>{t('Jerusalem','القدس')}</Link>
    </div>
    {local?<JerusalemExplore mapOnly={mapOnly}/>:<NationalExplore mapOnly={mapOnly}/>}
  </>
}
