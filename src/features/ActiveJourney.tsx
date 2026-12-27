import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Archive, Camera, Check, ImagePlus, LocateFixed, Mic, Pencil, Route, SlidersHorizontal, Stamp } from 'lucide-react'
import { api,demo } from '../lib/api'
import { distance,makePlan,revisionJourney } from '../lib/planner'
import { useApp,useAction,useLocationFix,useWalkingRoute } from '../lib/state'
import { useLanguage } from '../lib/i18n'
import type { Change, ChangeKind, Journey, Local, Revision } from '../lib/types'
import { AudioPlayer, BottomSheet, DemoTag, EmptyState, ErrorState, LoadingState, PageHeading, PlanStats } from '../components/ui'
import MapView from '../components/MapView'
import { accessLabel,PlaceOptions,StopList } from './JourneyBuilder'

const changeKinds: [ChangeKind,Local][] = [
  ['shorter',['Shorter remaining journey','اختصار الرحلة المتبقية']],['lessWalking',['Less walking','مشي أقل']],
  ['extraTime',['More available time','وقت إضافي']],['lowerBudget',['Lower remaining budget','ميزانية متبقية أقل']],
  ['moreFood',['More food stops','محطات طعام أكثر']],['anotherStop',['Visit another attraction','زيارة معلم آخر']],
  ['destination',['Change final destination','تغيير الوجهة النهائية']],
]
export function Replan({ journey, initial, onClose, initialRevision }: { journey:Journey; initial?:Change; onClose:() => void; initialRevision?:Revision }) {
  const { t } = useLanguage()
  const app = useApp()
  const [change,setChange] = useState<Change>(initial ?? { kind:'shorter' })
  const [result,setResult] = useState(initialRevision)
  const action = useAction()
  const before = journey.plan.stops.filter(stop => !journey.visited.includes(stop.id) && !journey.skipped.includes(stop.id))
  const earlier = makePlan(before,journey.preferences,journey.plan.explanation,journey.plan.geometry[0])
  function propose(event:FormEvent) {
    event.preventDefault()
    void action.run(() => api.ai.revise(journey,change,app.walkingPlaces),setResult)
  }
  return <BottomSheet title={t('Adjust your journey','عدّل رحلتك')} onClose={onClose}>
    {action.error && <ErrorState message={action.error}/>}
    {result ? <div className="stack">
      <p>{t(result.plan.explanation)}</p>
      <div className="comparison"><div><h3>{t('Before','قبل')}</h3><PlanStats plan={earlier}/></div><div><h3>{t('After','بعد')}</h3><PlanStats plan={result.plan}/></div></div>
      <div className="form-grid">
        <div><strong>{t('Added stops','المحطات المضافة')}</strong><p>{result.added.map(stop => t(stop.name)).join(', ') || t('None','لا يوجد')}</p></div>
        <div><strong>{t('Removed stops','المحطات المحذوفة')}</strong><p>{result.removed.map(stop => t(stop.name)).join(', ') || t('None','لا يوجد')}</p></div>
      </div>
      <MapView places={result.plan.stops} route={result.plan.geometry} numbered illustrative={result.plan.routeKind === 'illustrative'} height={265}/>
      <div className="actions"><button className="button primary" disabled={action.busy} onClick={() => void action.run(
        () => app.saveJourney(revisionJourney(journey,result)),() => { app.notify(t('Revised route applied','اعتُمد المسار المعدّل')); onClose() })}><Check size={18}/>{t('Apply revised route','اعتمد المسار المعدّل')}</button>
        <button className="button outline" onClick={() => setResult(undefined)}>{t('Change request','تعديل الطلب')}</button></div>
    </div> : <form className="stack" onSubmit={propose}>
      <label>{t('What would you like to change?','ما الذي تود تغييره؟')}<select value={change.kind} onChange={event => setChange({ kind:event.target.value as ChangeKind })}>
        {changeKinds.map(([kind,label]) => <option value={kind} key={kind}>{t(label)}</option>)}</select></label>
      {['shorter','extraTime','lowerBudget','lessWalking'].includes(change.kind) && <label>{
        change.kind === 'lowerBudget' ? t('New budget in NIS (optional)','الميزانية الجديدة بالشيكل (اختياري)') :
        change.kind === 'lessWalking' ? t('Kilometers to remove (optional)','الكيلومترات المراد تقليلها (اختياري)') :
        change.kind === 'shorter' ? t('Minutes to remove (optional)','الدقائق المراد تقليلها (اختياري)') : t('Minutes to add (optional)','الدقائق الإضافية (اختياري)')
      }<input type="number" min="0" step={change.kind === 'lessWalking' ? '0.1':'1'} value={change.value ?? ''} onChange={event => setChange({ ...change,value:event.target.value === '' ? undefined : Number(event.target.value) })}/></label>}
      {['anotherStop','destination'].includes(change.kind) && <label>{t('Choose a place','اختر مكاناً')}<select required value={change.placeId ?? ''} onChange={event => setChange({ ...change,placeId:event.target.value })}><option value="">{t('Select a stop','اختر محطة')}</option><PlaceOptions places={app.walkingPlaces.filter(place => !journey.visited.includes(place.id) && !journey.skipped.includes(place.id) && !place.categories.includes('hotel'))}/></select></label>}
      <button className="button primary" disabled={action.busy}>{action.busy ? t('Recalculating…','جارٍ تعديل المسار…') : t('Review revised route','راجع المسار المعدّل')}</button>
    </form>}
  </BottomSheet>
}

export default function ActiveJourney() {
  const { id } = useParams()
  const app = useApp()
  const { t } = useLanguage()
  const journey = app.journeys.find(item => item.id === id)
  if (app.loading && !journey) return <LoadingState/>
  if (!journey) return <div className="container page"><ErrorState message={app.error || t('Journey unavailable.','الرحلة غير متاحة.')} retry={app.retry}/><Link to="/journeys">{t('My journeys','رحلاتي')}</Link></div>
  return journey.status === 'active' ? <Navigation journey={journey}/> : <JourneyOverview journey={journey}/>
}

function JourneyOverview({ journey }: { journey:Journey }) {
  const { t } = useLanguage()
  const app = useApp()
  const action = useAction()
  return <div className="container page stack">
    <PageHeading title={journey.title} description={journey.plan.explanation} action={demo && <DemoTag/>}/>
    {journey.status === 'completed' && <div className="notice success"><Stamp size={24}/><span>{t('Journey complete. Your passport has been updated.','اكتملت الرحلة وتم تحديث جوازك الرقمي.')}</span><Link className="text-link" to="/passport">{t('View passport','عرض الجواز')}</Link></div>}
    <div className="actions">
      {journey.status === 'planned' && <button className="button primary" disabled={action.busy} onClick={() => void action.run(() => app.saveJourney({ ...journey,status:'active' }))}><Route size={18}/>{t('Start journey','ابدأ الرحلة')}</button>}
      {journey.status === 'archived' ? <button className="button outline" disabled={action.busy} onClick={() => void action.run(() => app.saveJourney({ ...journey,status:journey.completedAt ? 'completed':'planned' }))}>{t('Restore journey','استعد الرحلة')}</button> :
      <button className="button outline" disabled={action.busy} onClick={() => void action.run(() => app.saveJourney({ ...journey,status:'archived' }))}><Archive size={17}/>{t('Archive','أرشفة')}</button>}
      {journey.status === 'planned' && <Link className="button outline" to={'/journeys/' + journey.id + '/edit'}><Pencil size={17}/>{t('Edit journey','تعديل الرحلة')}</Link>}
    </div>
    {action.error && <ErrorState message={action.error}/>}
    <div className="split-layout"><section className="panel stack"><PlanStats plan={journey.plan}/><StopList stops={journey.plan.stops} preferences={journey.preferences}/></section>
    <MapView places={journey.plan.stops} route={journey.plan.geometry} numbered illustrative={journey.plan.routeKind === 'illustrative'} height={430}/></div>
  </div>
}

function Navigation({ journey }: { journey:Journey }) {
  const { t } = useLanguage()
  const app = useApp()
  const navigate = useNavigate()
  const gps = useLocationFix(true)
  const action = useAction()
  const [arrived,setArrived] = useState(false)
  const [replan,setReplan] = useState(false)
  const [finish,setFinish] = useState(false)
  const pending = journey.plan.stops.filter(stop => !journey.visited.includes(stop.id) && !journey.skipped.includes(stop.id))
  const current = pending.find(stop => stop.id === journey.currentId) ?? pending[0]
  const ordered = current ? [current,...pending.filter(stop => stop.id !== current.id)] : []
  const done = journey.visited.length + journey.skipped.length
  const last = journey.plan.stops.find(stop => stop.id === journey.visited.at(-1))
  const route = makePlan(ordered,journey.preferences,journey.plan.explanation,gps.point ?? last?.point ?? journey.plan.geometry[0])
  const walking = useWalkingRoute(route.geometry)
  const live = walking.value
  useEffect(() => { setArrived(false) },[current?.id])
  function record(visit:boolean) {
    if (!current) return
    const key = visit ? 'visited' : 'skipped'
    const origin = last?.point ?? journey.plan.geometry[0] ?? current.point
    const estimatedWalkedKm = (journey.estimatedWalkedKm ?? 0) + (visit ? distance(origin,current.point)*1.25 : 0)
    void action.run(() => app.saveJourney({ ...journey,[key]:[...journey[key],current.id],currentId:undefined,estimatedWalkedKm }),() => {
      setArrived(false)
      app.notify(visit ? t('Visit recorded. Passport stamp earned.','سُجّلت الزيارة. حصلت على ختم في جوازك.') : t('Stop skipped','تُجاوزت المحطة'))
    })
  }
  function complete() {
    void action.run(() => app.saveJourney({ ...journey,status:'completed',completedAt:new Date().toISOString(),skipped:[...journey.skipped,...pending.map(place => place.id)],currentId:undefined }),() => {
      app.notify(t('Journey completed','اكتملت الرحلة')); navigate('/passport')
    })
  }
  return <div className={'container page stack ' + (journey.preferences.visual ? 'large-copy':'')}>
    <PageHeading title={journey.title} description={['Active journey','رحلة جارية']} action={demo && <DemoTag/>}/>
    <div className="split-layout active-grid">
      <div className="stack">
        <MapView places={ordered} route={live?.geometry ?? route.geometry} user={gps.point}
          selected={current?.id} onSelect={place => void action.run(() => app.saveJourney({ ...journey,currentId:place.id }))}
          onLocate={gps.locate} numbered illustrative={!live} height={440}/>
        <div className="actions">
          <button className="button outline" onClick={gps.locate}><LocateFixed size={17}/>{t('Use my location','استخدم موقعي')}</button>
          <Link className="button outline" to="/vision"><Camera size={17}/>{t('Discover Jerusalem','اكتشف القدس')}</Link>
          <Link className="button outline" to="/fair-price">{t('Fair Price Guide','دليل السعر العادل')}</Link>
        </div>
        <p className="notice">{gps.status === 'denied' ? t('GPS permission was denied. You can still confirm stops manually.','رُفض إذن تحديد الموقع. يمكنك تأكيد المحطات يدوياً.') : gps.status === 'pending' ? t('Searching for your location…','جارٍ البحث عن موقعك…') : gps.status === 'unavailable' ? t('GPS unavailable. You can still confirm visits manually.','الموقع غير متاح. أَكّد الزيارات يدوياً.') : gps.status === 'ready' ? t('Your device location is visible on the map.','موقع جهازك ظاهر على الخريطة.') : t('Enable GPS to show your position on the map.','فعّل تحديد الموقع لعرض موقعك على الخريطة.')}
        {' '}{!live && t('Walking directions are unavailable. The dashed line is an estimate between stops.','إرشادات المشي غير متاحة. الخط المتقطع تقديري بين المحطات.')}</p>
      </div>
      <section className="panel stack">
        <div><strong>{done}/{journey.plan.stops.length} {t('stops processed','محطات منجزة')}</strong><progress max={Math.max(1,journey.plan.stops.length)} value={done} aria-label={t('Journey progress','تقدّم الرحلة')}/></div>
        <PlanStats plan={live ? { ...route,km:live.km,minutes:live.minutes + ordered.reduce((total,stop) => total+stop.minutes,0) } : route}/>
        {action.error && <ErrorState message={action.error}/>}
        {current ? <>
          <div className="current-stop"><span>{t('Current stop','المحطة الحالية')}</span><Link to={'/places/' + current.id}><h2>{t(current.name)}</h2></Link><p>{t(accessLabel(current))}</p>
            {journey.preferences.audio && <AudioPlayer text={current.intro[journey.preferences.language === 'ar' ? 1 : 0]}/>}</div>
          <div className="actions">
            <button className="button primary" onClick={() => arrived ? record(true) : setArrived(true)} disabled={action.busy}><Check size={18}/>{arrived ? t('Mark visited','سجّل الزيارة') : t('Confirm arrival','أكّد الوصول')}</button>
            <button className="button outline" onClick={() => record(false)} disabled={action.busy}>{t('Skip stop','تجاوز المحطة')}</button>
          </div>
          {pending.length > 1 && <label>{t('Go to another stop','الانتقال إلى محطة أخرى')}<select value={current.id} onChange={event => void action.run(() => app.saveJourney({ ...journey,currentId:event.target.value }))}><PlaceOptions places={pending}/></select></label>}
          <StopList stops={ordered.slice(1)} preferences={{ ...journey.preferences,detail:'short' }}/>
        </> : <EmptyState title={['All stops handled','تم التعامل مع جميع المحطات']}/>}
        <div className="actions">
          <button className="button outline" disabled={!pending.length} onClick={() => setReplan(true)}><SlidersHorizontal size={17}/>{t('Adjust journey','عدّل الرحلة')}</button>
          <button className="button outline" onClick={() => app.setAssistant({ journeyId:journey.id,stopId:current?.id })}><Mic size={17}/>{t('AI assistant','المساعد الذكي')}</button>
          <Link className="button outline" to={'/feed?compose=1&journey=' + journey.id + (current ? '&place=' + current.id : '')}><ImagePlus size={17}/>{t('Share a photo','شارك صورة')}</Link>
          <button className="button primary" disabled={action.busy || !done} onClick={() => pending.length ? setFinish(true) : complete()}>{t('Complete journey','أكمل الرحلة')}</button>
        </div>
      </section>
    </div>
    {replan && <Replan journey={journey} onClose={() => setReplan(false)}/>}
    {finish && <BottomSheet title={t('Complete this journey?','إكمال هذه الرحلة؟')} onClose={() => setFinish(false)}><p>{t('Remaining stops will be marked as skipped.','ستُسجّل المحطات المتبقية على أنها متجاوزة.')}</p><button className="button primary" disabled={action.busy} onClick={complete}>{t('Confirm completion','أكّد الإكمال')}</button></BottomSheet>}
  </div>
}
