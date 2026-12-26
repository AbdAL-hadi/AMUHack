import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Sparkles } from 'lucide-react'
import { api,demo } from '../lib/api'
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
  const { t } = useLanguage()
  const app = useApp()
  const existing = app.trips.find(trip => trip.id === id)
  if (id && app.loading) return <LoadingState/>
  if (id && !existing) return <div className="container page"><ErrorState message={app.error || t('Trip unavailable.','الإقامة غير متاحة.')} retry={app.retry}/></div>
  return <TripForm key={id ?? 'new'} existing={existing}/>
}

function TripForm({ existing }: { existing?:Trip }) {
  const { t } = useLanguage()
  const app = useApp()
  const navigate = useNavigate()
  const action = useAction()
  const [input,setInput] = useState(existing?.input ?? initial)
  const [trip,setTrip] = useState(existing)
  const [open,setOpen] = useState<number>()
  function set<K extends keyof TripInput>(key:K,value:TripInput[K]) { setInput(state => ({ ...state,[key]:value })) }
  const total = trip ? trip.costs.stay + trip.costs.dining + trip.costs.attractions : 0
  return <div className="container page stack">
    <PageHeading title={['Plan your stay','خطّط لإقامتك']} description={['Organize up to ten days of sightseeing, local food and time to rest.','نظّم ما يصل إلى عشرة أيام من الزيارات والطعام المحلي والاستراحة.']} action={demo && <DemoTag/>}/>
    {action.error && <ErrorState message={action.error}/>}
    {trip ? <div className="stack">
      <div className="split-layout">
        <section className="panel stack"><h2>{t('Accommodation and dining','الإقامة والطعام')}</h2>
          <Link to={'/places/' + trip.hotel.id}><strong>{t(trip.hotel.name)}</strong></Link>
          <p>{trip.hotel.cost} {t('NIS per night, estimated','شيكل لليلة، تقديري')}</p>
          {trip.dining.map(place => <p key={place.id}><Link to={'/places/' + place.id}>{t(place.name)}</Link> · {place.cost} {t('NIS estimated','شيكل تقديري')}</p>)}
        </section>
        <section className="panel stack"><h2>{t('Estimated budget','الميزانية التقديرية')}</h2><strong className="big-number">{total} {t('NIS','شيكل')}</strong>
          <div className="meta"><span>{t('Stay','الإقامة')} {trip.costs.stay}</span><span>{t('Dining','الطعام')} {trip.costs.dining}</span><span>{t('Attractions','المعالم')} {trip.costs.attractions}</span></div>
          <p className="notice">{total > trip.input.budget ? t('This estimate exceeds your budget.','هذا التقدير يتجاوز ميزانيتك.') : t('Some attraction prices may be unverified.','قد تكون بعض أسعار المعالم غير مؤكدة.')}</p>
        </section>
      </div>
      <div className="actions"><button className="button primary" disabled={action.busy} onClick={() => void action.run(() => app.saveTrip(trip),result => { app.notify(t('Trip saved','حُفظت الإقامة')); navigate('/trips/' + result.id) })}>{t('Save trip','احفظ الإقامة')}</button>
        <button className="button outline" onClick={() => setTrip(undefined)}>{t('Edit trip','عدّل الإقامة')}</button></div>
      {trip.days.map((day,index) => <section className="panel stack" key={day.id}>
        <div className="row wrap"><div><h3>{t('Day','اليوم')} {index+1} · {t(day.title)}</h3><p>{day.preferences.date} · {day.plan.stops.length} {t('stops','محطات')}</p></div>
        <button className="button outline" aria-expanded={open === index} onClick={() => setOpen(open === index ? undefined : index)}>{t('Daily map','خريطة اليوم')}</button></div>
        {open === index && <><MapView places={day.plan.stops} route={day.plan.geometry} numbered illustrative={day.plan.routeKind === 'illustrative'} height={295}/><StopList stops={day.plan.stops}/></>}
        <button className="text-link" disabled={action.busy} onClick={() => {
          if (app.journeys.some(journey => journey.id === day.id)) { navigate('/journeys/' + day.id); return }
          void action.run(() => app.saveJourney(day),result => navigate('/journeys/' + result.id))
        }}>{t('Open day journey','افتح رحلة اليوم')}</button>
      </section>)}
    </div> : action.busy ? <LoadingState label={t('Planning your stay…','جارٍ التخطيط لإقامتك…')}/> :
      <form className="panel form-panel stack" onSubmit={event => {
        event.preventDefault()
        void action.run(() => api.trips.plan(input),result => { setTrip(existing ? { ...result,id:existing.id } : result); scrollAppToTop() })
      }}>
        <div className="form-grid"><label>{t('Arrival date','تاريخ الوصول')}<input type="date" required value={input.arrival} onChange={event => set('arrival',event.target.value)}/></label>
          <label>{t('Number of days','عدد الأيام')}<input required type="number" min="1" max="10" value={input.days} onChange={event => set('days',Number(event.target.value))}/></label>
          <label>{t('Total budget (NIS)','الميزانية الإجمالية (شيكل)')}<input required type="number" min="0" value={input.budget} onChange={event => set('budget',Number(event.target.value))}/></label>
          <label>{t('Available hours per day','الساعات المتاحة يومياً')}<input required type="number" min="1" max="14" value={input.hours} onChange={event => set('hours',Number(event.target.value))}/></label>
          <label>{t('Accommodation','الإقامة')}<select value={input.hotel} onChange={event => set('hotel',event.target.value)}><option value="local">{t('Local guesthouse','دار ضيافة محلية')}</option><option value="budget">{t('Budget stay','إقامة اقتصادية')}</option><option value="comfort">{t('Comfort hotel','فندق مريح')}</option></select></label>
          <label>{t('Food preferences','تفضيلات الطعام')}<select value={input.food} onChange={event => set('food',event.target.value)}><option value="local">{t('Local meals','وجبات محلية')}</option><option value="light">{t('Light meals and cafés','وجبات خفيفة ومقاهٍ')}</option></select></label>
        </div>
        <fieldset><legend>{t('Overall interests','الاهتمامات العامة')}</legend><InterestPicker values={input.interests} onChange={values => set('interests',values)}/></fieldset>
        <label className="check"><input type="checkbox" checked={input.custom} onChange={event => set('custom',event.target.checked)}/>{t('Choose a theme for individual days','اختر موضوعاً لكل يوم')}</label>
        {input.custom && <div className="form-grid">{Array.from({ length:Math.min(10,input.days) },(_,i) => <label key={i}>{t('Day','اليوم')} {i+1}
          <select value={input.themes[i] ?? ''} onChange={event => { const themes = [...input.themes]; themes[i] = event.target.value as Category; set('themes',themes) }}>
          <option value="">{t('Automatic','تلقائي')}</option>{Object.entries(categories).filter(([key]) => key !== 'hotel').map(([key,label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>)}</div>}
        <button className="button primary"><Sparkles size={18}/>{t('Generate trip','أنشئ خطة الإقامة')}</button>
      </form>}
    {existing && <Link to="/journeys" className="text-link"><CalendarDays size={17}/>{t('My journeys','رحلاتي')}</Link>}
  </div>
}
