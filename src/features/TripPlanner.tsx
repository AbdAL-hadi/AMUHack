import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Sparkles } from 'lucide-react'
import { api } from '../lib/api'
import { liveDiscovery } from '../lib/http'
import { categories,dateOffset } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp } from '../lib/state'
import type { Category,Trip,TripInput } from '../lib/types'
import { DemoTag,ErrorState,LoadingState,PageHeading,scrollAppToTop } from '../components/ui'
import MapView from '../components/MapView'
import { InterestPicker,StopList } from './JourneyBuilder'

const initial:TripInput = { arrival:dateOffset(0),days:3,budget:1200,hours:5,hotel:'local',food:'local',interests:[],custom:false,themes:[] }

export default function TripPlanner() {
  const { id } = useParams()
  const { t,lang } = useLanguage()
  const app = useApp()
  const existing = app.trips.find(trip => trip.id === id)
  if (id && app.loading) return <LoadingState/>
  if (id && !existing) return <div className="container page"><ErrorState message={app.error || t('Trip unavailable.','الإقامة غير متاحة.')} retry={app.retry}/></div>
  return <TripForm key={id ?? 'new'} existing={existing}/>
}

function TripForm({ existing }: { existing?:Trip }) {
  const { t,lang } = useLanguage()
  const app = useApp()
  const navigate = useNavigate()
  const action = useAction()
  const [input,setInput] = useState(existing?.input ?? initial)
  const [trip,setTrip] = useState(existing)
  const [open,setOpen] = useState<number>()
  function set<K extends keyof TripInput>(key:K,value:TripInput[K]) { setInput(state => ({ ...state,[key]:value })) }
  const total = trip ? (trip.costs.stay ?? 0) + (trip.costs.dining ?? 0) + trip.costs.attractions : 0
  const incomplete = trip && (trip.costs.stay === null || trip.costs.dining === null || trip.days.some(day => day.plan.unknownCosts))
  return <div className="container page stack">
    <PageHeading title={['Plan a Jerusalem stay','خطّط لإقامة في القدس']} description={['Organize up to ten days in Jerusalem, with sightseeing, local food and time to rest.','نظّم ما يصل إلى عشرة أيام في القدس للزيارات والطعام المحلي والاستراحة.']} action={!liveDiscovery && <DemoTag/>}/>
    {action.error && <ErrorState message={action.error}/>}
    {!existing && app.catalogError && <ErrorState message={app.catalogError} retry={app.reloadCatalog}/>}
    {trip ? <div className="stack">
      {trip.plannerSource && <p className="notice">{trip.plannerSource === 'ai' ? t('AI-planned itinerary','خطة مدعومة بالذكاء الاصطناعي') : t('Rules-based itinerary','خطة مبنية على القواعد')}</p>}
      <div className="split-layout">
        <section className="panel stack"><h2>{t('Accommodation and dining','الإقامة والطعام')}</h2>
          {trip.hotel ? <><Link to={'/places/' + trip.hotel.id}><strong>{t(trip.hotel.name)}</strong></Link>
          <p>{trip.hotel.cost === null ? t('Nightly price unavailable','سعر الليلة غير متاح') : trip.hotel.cost + ' ' + t('NIS per night, estimated','شيكل لليلة، تقديري')}</p></> : <p>{t('No Jerusalem accommodation is listed.','لا توجد أماكن إقامة مدرجة في القدس.')}</p>}
          {trip.dining.length ? trip.dining.map(place => <p key={place.id}><Link to={'/places/' + place.id}>{t(place.name)}</Link> · {trip.costs.dining === null || place.cost === null ? t('Meal price unavailable','سعر الوجبة غير متاح') : place.cost + ' ' + t('NIS estimated','شيكل تقديري')}</p>) :
            <p>{t('No Jerusalem dining options are listed.','لا توجد خيارات طعام مدرجة في القدس.')}</p>}
        </section>
        <section className="panel stack"><h2>{incomplete ? t('Known cost estimate','تقدير التكاليف المعروفة') : t('Estimated budget','الميزانية التقديرية')}</h2><strong className="big-number">{incomplete && !total ? t('Unavailable','غير متاح') : total + ' ' + t('NIS','شيكل')}</strong>
          <div className="meta"><span>{t('Stay','الإقامة')} {trip.costs.stay ?? t('Unknown','غير معروفة')}</span><span>{t('Dining','الطعام')} {trip.costs.dining ?? t('Unknown','غير معروف')}</span><span>{t('Known attraction costs','تكاليف المعالم المعروفة')} {trip.costs.attractions} {t('NIS','شيكل')}</span></div>
          {total > trip.input.budget && <p className="notice">{t('This estimate exceeds your budget.','هذا التقدير يتجاوز ميزانيتك.')}</p>}
          {incomplete && <p className="notice">{t('Confirm missing prices before budgeting for your trip.','تحقّق من الأسعار الناقصة قبل وضع ميزانية رحلتك.')}</p>}
        </section>
      </div>
      <div className="actions"><button className="button primary" disabled={action.busy} onClick={() => void action.run(() => app.saveTrip(trip),result => { app.notify(t('Trip saved','حُفظت الإقامة')); navigate('/trips/' + result.id) })}>{t('Save trip','احفظ الإقامة')}</button>
        <button className="button outline" onClick={() => setTrip(undefined)}>{t('Edit trip','عدّل الإقامة')}</button></div>
      {trip.days.map((day,index) => <section className="panel stack" key={day.id}>
        <div className="row wrap"><div><h3>{t('Day','اليوم')} {index+1} · {t(day.title)}</h3><p>{day.preferences.date} · {day.plan.stops.length} {t('stops','محطات')}</p></div>
        <button className="button outline" aria-expanded={open === index} onClick={() => setOpen(open === index ? undefined : index)}>{t('Daily map','خريطة اليوم')}</button></div>
        {open === index && <><MapView places={day.plan.stops} route={day.plan.geometry} numbered illustrative={day.plan.routeKind === 'illustrative'} height={295}/><StopList stops={day.plan.stops}/></>}
        <button className="text-link" disabled={action.busy || !day.plan.stops.length} onClick={() => {
          if (app.journeys.some(journey => journey.id === day.id)) { navigate('/journeys/' + day.id); return }
          void action.run(() => app.saveJourney(day),result => navigate('/journeys/' + result.id))
        }}>{t('Open day journey','افتح رحلة اليوم')}</button>
      </section>)}
    </div> : action.busy ? <LoadingState label={t('Planning your stay…','جارٍ التخطيط لإقامتك…')}/> :
      <form className="panel form-panel stack" onSubmit={event => {
        event.preventDefault()
        void action.run(() => api.trips.plan(input,liveDiscovery ? app.places : undefined,lang),result => { setTrip(existing ? { ...result,id:existing.id } : result); scrollAppToTop() })
      }}>
        <div className="form-grid"><label>{t('Arrival date','تاريخ الوصول')}<input type="date" required value={input.arrival} onChange={event => set('arrival',event.target.value)}/></label>
          <label>{t('Number of days','عدد الأيام')}<input required type="number" min="1" max="10" value={input.days} onChange={event => set('days',Number(event.target.value))}/></label>
          <label>{t('Total budget (NIS)','الميزانية الإجمالية (شيكل)')}<input required type="number" min={liveDiscovery ? 1:0} value={input.budget} onChange={event => set('budget',Number(event.target.value))}/></label>
          <label>{t('Available hours per day','الساعات المتاحة يومياً')}<input required type="number" min="1" max="14" value={input.hours} onChange={event => set('hours',Number(event.target.value))}/></label>
          <label>{t('Accommodation','الإقامة')}<select disabled={liveDiscovery} value={input.hotel} onChange={event => set('hotel',event.target.value)}><option value="local">{t('Local guesthouse','دار ضيافة محلية')}</option><option value="budget">{t('Budget stay','إقامة اقتصادية')}</option><option value="comfort">{t('Comfort hotel','فندق مريح')}</option></select></label>
          <label>{t('Food preferences','تفضيلات الطعام')}<select disabled={liveDiscovery} value={input.food} onChange={event => set('food',event.target.value)}><option value="local">{t('Local meals','وجبات محلية')}</option><option value="light">{t('Light meals and cafés','وجبات خفيفة ومقاهٍ')}</option></select></label>
        </div>
        {liveDiscovery && <p className="notice">{t('The connected planner selects accommodation and dining using proximity and budget.','يختار المخطط المتصل الإقامة والطعام حسب القرب والميزانية.')}</p>}
        <fieldset><legend>{t('Overall interests','الاهتمامات العامة')}</legend><InterestPicker values={input.interests} onChange={values => set('interests',values)}/></fieldset>
        <label className="check"><input type="checkbox" checked={input.custom} onChange={event => set('custom',event.target.checked)}/>{t('Choose a theme for individual days','اختر موضوعاً لكل يوم')}</label>
        {input.custom && <div className="form-grid">{Array.from({ length:Math.min(10,input.days) },(_,i) => <label key={i}>{t('Day','اليوم')} {i+1}
          <select value={input.themes[i] ?? ''} onChange={event => { const themes = [...input.themes]; themes[i] = event.target.value as Category; set('themes',themes) }}>
          <option value="">{t('Automatic','تلقائي')}</option>{Object.entries(categories).filter(([key]) => key !== 'hotel').map(([key,label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>)}</div>}
        <button className="button primary" disabled={app.catalogLoading || !!app.catalogError}><Sparkles size={18}/>{t('Generate trip','أنشئ خطة الإقامة')}</button>
      </form>}
    {existing && <Link to="/journeys" className="text-link"><CalendarDays size={17}/>{t('My journeys','رحلاتي')}</Link>}
  </div>
}

