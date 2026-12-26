import { useState } from 'react'
import { Link,useNavigate,useParams,useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, List, Map, MapPin, Navigation, Search, Sparkles, Plus } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import { api,demo } from '../lib/api'
import { categories,photo } from '../lib/catalog'
import { useAction,useApp,useLocationFix,useResource,useWalkingRoute } from '../lib/state'
import { makePlan } from '../lib/planner'
import type { Category,Place } from '../lib/types'
import { AudioPlayer,BottomSheet,DemoTag,EmptyState,ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'
import MapView from '../components/MapView'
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

export default function Explore({ mapOnly = false }: { mapOnly?:boolean }) {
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
  const [selected,setSelected] = useState<Place>()
  const [add,setAdd] = useState<Place>()
  const [eventView,setEventView] = useState(false)
  const events = useResource(api.events.list)
  const focused = app.places.find(place => place.id === query.get('place'))
  const journey = app.journeys.find(item => item.id === query.get('journey'))
  const current = selected ?? focused
  const searchValue = search.trim().toLowerCase()
  const filter = (place:Place) => (!category || place.categories.includes(category as Category))
    && (!accessible || place.access === 'step-free') && (!family || place.family) && (!saved || app.saved.includes(place.id))
    && (!searchValue || place.name.some(name => name.toLowerCase().includes(searchValue)))
  const places = journey ? journey.plan.stops.filter(filter) : app.places.filter(filter)
  const filtered = eventView ? places.filter(place => events.value?.some(event => event.placeId === place.id)) : places
  const featured = app.places.find(place => place.id === 'dome')
  const navHere = query.get('navigate') === '1'
  const routePoints = journey?.plan.geometry ?? (navHere && (gps.point ?? app.location) && current ? [(gps.point ?? app.location)!,current.point] : [])
  const routing = useWalkingRoute(routePoints,journey?.plan.routeKind === 'walking')
  const route = routing.value?.geometry ?? routePoints
  return <div className="container page stack">
    <PageHeading title={mapOnly ? ['Jerusalem map','خريطة القدس'] : ['Explore Jerusalem','استكشف القدس']}
      description={mapOnly ? ['Find places, explore the Old City and view your journey.','اعثر على الأماكن واستكشف البلدة القديمة واعرض رحلتك.'] : ['Find landmarks, local food and the streets in between.','اعثر على المعالم والطعام المحلي والأزقة التي تجمعها.']} action={demo && <DemoTag/>}/>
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
      view === 'map' ? <><MapView places={filtered} route={route} user={gps.point ?? app.location} selected={current?.id} onSelect={setSelected}
        onLocate={gps.locate} numbered={!!journey} illustrative={journey ? journey.plan.routeKind === 'illustrative' && !routing.value : !routing.value} height={470}/>
        {gps.status === 'denied' && <p className="notice">{t('Location permission was denied.','رُفض إذن تحديد الموقع.')}</p>}
        {gps.status === 'unavailable' && <p className="notice">{t('Your location is unavailable.','موقعك غير متاح.')}</p>}
        {navHere && <p className="notice">{routing.value ? t('Walking route supplied by the routing service.','مسار مشي من خدمة التوجيه.') : t('Walking directions unavailable. Recenter to show your position if GPS is available.','إرشادات المشي غير متاحة. وسّط الخريطة لإظهار موقعك إن توفر GPS.')}</p>}
        {eventView && events.error && <ErrorState message={events.error} retry={events.retry}/>}
        {current && <div className="panel row wrap"><div><h3>{t(current.name)}</h3><p>{t(current.intro)}</p>
          {eventView && events.value?.filter(event => event.placeId === current.id).map(event => <Link className="text-link" key={event.id} to={'/events/' + event.id}>{t(event.title)}</Link>)}
        </div><div className="actions"><Link className="button primary" to={'/places/' + current.id}>{t('Place details','تفاصيل المكان')}</Link><button className="button outline" onClick={() => setAdd(current)}><Plus size={17}/>{t('Add to journey','أضف إلى رحلة')}</button></div></div>}
        {!filtered.length && <EmptyState title={['No places match your filters','لا توجد أماكن تطابق عوامل التصفية']}/>}</> :
      filtered.length ? <div className="card-grid">{filtered.map(place => <PlaceCard key={place.id} place={place}/>)}</div> : <EmptyState title={['No places match your filters','لا توجد أماكن تطابق عوامل التصفية']}/>}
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
  const place = app.places.find(item => item.id === id)
  if (app.catalogLoading) return <LoadingState/>
  if (!place) return <div className="container page"><ErrorState message={app.catalogError || t('This place is unavailable.','هذا المكان غير متاح.')} retry={app.reloadCatalog}/></div>
  return <>
    <section className="place-hero" style={{ backgroundImage:'url(' + (place.photo || photo('outlook')) + ')' }}><div className="container">
      <Link className="back-link" to="/explore"><ArrowLeft size={17} className="directional"/>{t('Explore','استكشف')}</Link>
      <span className="hero-kicker"><MapPin size={16}/>{t(place.neighborhood)}</span><h1>{t(place.name)}</h1>
      <p lang={lang === 'en' ? 'ar':'en'}>{place.name[lang === 'en' ? 1 : 0]}</p></div></section>
    <div className="container page stack">
      <div className="actions"><button className="button primary" onClick={() => setAdd(true)}><Plus size={18}/>{t('Add to journey','أضف إلى رحلة')}</button>
        <button className="button outline" onClick={() => navigate('/map?navigate=1&place=' + place.id)}><Navigation size={18}/>{t('Navigate here','انتقل إلى هنا')}</button>
        <button className="button outline" onClick={() => app.setAssistant({ placeId:place.id })}><Sparkles size={18}/>{t('Ask AI about this place','اسأل المساعد عن هذا المكان')}</button>
        <button className="button outline" disabled={action.busy} aria-pressed={app.saved.includes(place.id)} onClick={() => void action.run(() => app.savePlace(place.id))}><Bookmark size={17}/>{app.saved.includes(place.id) ? t('Saved','محفوظ') : t('Save place','احفظ المكان')}</button></div>
      {action.error && <ErrorState message={action.error}/>}
      <div className="split-layout">
        <article className="panel stack"><h2>{t('About this place','عن المكان')}</h2><p>{t(place.intro)}</p><h3>{t('Cultural significance','الأهمية الثقافية')}</h3><p>{t(place.significance)}</p>
          <AudioPlayer text={t(place.intro) + ' ' + t(place.significance)}/>
          {(place.video || stories.value?.some(story => story.placeId === place.id && story.media && story.kind !== 'audio')) && <>
            <h3>{t('Video story','حكاية مصوّرة')}</h3>
            <video controls preload="none" poster={place.photo} src={place.video ?? stories.value?.find(story => story.placeId === place.id && story.media && story.kind !== 'audio')?.media} aria-label={t('Video story','حكاية مصوّرة')}/>
          </>}
          {place.source && <a className="text-link" href={place.source} target="_blank" rel="noreferrer">{t('UNESCO heritage listing','صفحة التراث لدى اليونسكو')}</a>}
        </article>
        <aside className="stack"><section className="panel stack"><h2>{t('Visit information','معلومات الزيارة')}</h2>
          <p><strong>{t('Opening hours','ساعات العمل')}</strong><br/>{place.hours ? t(place.hours) : t('Unverified. Check with the site before visiting.','غير مؤكدة. تحقّق من الموقع قبل الزيارة.')}</p>
          <p><strong>{t('Estimated visit','مدة الزيارة التقديرية')}</strong><br/>{place.minutes} {t('minutes','دقيقة')}</p>
          <p><strong>{t('Estimated cost','التكلفة التقديرية')}</strong><br/>{place.cost === null ? t('Unknown','غير معروفة') : place.cost + ' ' + t('NIS','شيكل')}</p>
          <p><strong>{t('Accessibility','إمكانية الوصول')}</strong><br/>{t(accessLabel(place))}</p></section>
          <MapView places={[place]} height={260}/>
        </aside>
      </div>
    </div>
    {add && <AddPlace place={place} onClose={() => setAdd(false)}/>}
  </>
}
