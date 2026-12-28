import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Sparkles } from 'lucide-react'
import { api } from '../lib/api'
import { liveDiscovery } from '../lib/http'
import { categories,dateOffset } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp } from '../lib/state'
import type { AccommodationPreference,Category,FoodPreference,Local,Trip,TripInput,TripRecommendation } from '../lib/types'
import { DemoTag,ErrorState,LoadingState,PageHeading,scrollAppToTop } from '../components/ui'
import MapView from '../components/MapView'
import { InterestPicker,StopList } from './JourneyBuilder'

const automatic:Local = ['Automatic recommendation','اقتراح تلقائي']
const accommodationOptions:Record<AccommodationPreference,Local> = {
  automatic, budget:['Budget accommodation','إقامة اقتصادية'], guesthouse:['Local guesthouse','دار ضيافة محلية'], comfort:['Comfort hotel','فندق مريح'],
}
const foodOptions:Record<FoodPreference,Local> = {
  automatic, traditional:['Traditional Palestinian food','أكل فلسطيني تقليدي'], light:['Light meals and cafés','وجبات خفيفة ومقاهٍ'], vegetarian:['Vegetarian meals','وجبات نباتية'],
}
const initial:TripInput = { arrival:dateOffset(0),days:3,budget:1200,hours:5,hotel:'automatic',food:'automatic',interests:[],custom:false,themes:[] }

function restoreInput(input?:TripInput):TripInput {
  if (!input) return initial
  const {hotel,food}:{hotel:string;food:string} = input
  return {
    ...input,
    hotel:hotel==='local' ? 'guesthouse' : Object.hasOwn(accommodationOptions,hotel) ? hotel as AccommodationPreference : 'automatic',
    food:food==='local' ? 'traditional' : Object.hasOwn(foodOptions,food) ? food as FoodPreference : 'automatic',
  }
}

function Recommendation({record,nights=0}:{record:TripRecommendation;nights?:number}) {
  const {t} = useLanguage()
  return <>
    {record.preferenceMatch === 'alternative' && <span className="mini-label">{t('Nearby alternative','بديل قريب')}</span>}
    {record.placeId ? <Link className="text-link" to={'/places/' + record.placeId}>{t(record.name)}</Link> : <strong>{t(record.name)}</strong>}
    <p>{t(record.explanation)}</p>
    {record.cost === null
      ? <p className="meta">{nights ? t('Nightly price unavailable','سعر الليلة غير متاح') : t('Meal price unavailable','سعر الوجبة غير متاح')}</p>
      : <p className="meta">{record.cost} {nights
        ? t(`NIS estimated for ${nights} ${nights === 1 ? 'night' : 'nights'}`,`شيكل تقديري للإقامة (${nights} ليلة)`)
        : t('NIS estimated for the meal','شيكل تقديري للوجبة')}
        {nights>0 && record.unitCost!==null && <> · {record.unitCost} {t('NIS per night','شيكل لليلة')}</>}</p>}
  </>
}

function HospitalityResults({trip}:{trip:Trip}) {
  const {t} = useLanguage()
  const {hotel,dining} = trip.recommendations ?? {}
  const nights=trip.days.length-1
  return <section className="panel stack">
    <h2>{t('Accommodation and dining','الإقامة والطعام')}</h2>
    <div className="stack">
      <div className="trip-recommendation">
        <h3>{t('Accommodation','الإقامة')}</h3>
        <p className="meta">{t(accommodationOptions[trip.input.hotel] ?? automatic)}</p>
        {nights<1 ? <p>{t('No overnight stay is needed for a day trip.','الرحلة ليوم واحد ولا تحتاج إلى مبيت.')}</p>
          : hotel ? <Recommendation record={hotel} nights={nights}/>
          : trip.hotel ? <Link className="text-link" to={'/places/'+trip.hotel.id}>{t(trip.hotel.name)}</Link>
          : <p>{t('No verified accommodation was found for this plan.','لم نجد مكان إقامة موثّقًا لهذه الخطة.')}</p>}
      </div>
      <div className="trip-recommendation">
        <h3>{t('Dining','الطعام')}</h3>
        <p className="meta">{t(foodOptions[trip.input.food] ?? automatic)}</p>
        {dining?.length ? <ol className="trip-dining">
          {dining.map(({day,recommendation})=><li key={day} className="trip-recommendation">
            <h4>{t('Day','اليوم')} {day}</h4>
            <Recommendation record={recommendation}/>
          </li>)}
        </ol> : trip.dining?.length ? trip.dining.map(place=><Link className="text-link" key={place.id} to={'/places/'+place.id}>{t(place.name)}</Link>)
          : <p>{trip.input.food === 'vegetarian'
            ? t('The catalog does not confirm vegetarian meals near this route. You can check menus directly or edit your food preference and regenerate the trip.','الدليل لا يؤكد وجود وجبات نباتية قرب المسار. تحقّق من قوائم الطعام مباشرةً أو عدّل تفضيل الطعام وأعد إنشاء الرحلة.')
            : t('No verified dining recommendation is available for this plan.','لا يوجد اقتراح طعام موثّق لهذه الخطة.')}</p>}
      </div>
    </div>
  </section>
}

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
  const [input,setInput] = useState(()=>restoreInput(existing?.input))
  const [trip,setTrip] = useState(existing)
  const [open,setOpen] = useState<number>()
  function set<K extends keyof TripInput>(key:K,value:TripInput[K]) { setInput(state => ({ ...state,[key]:value })) }
  const knownMeals = trip?.recommendations?.dining.reduce((sum,{recommendation})=>sum+(recommendation.cost ?? 0),0) ?? 0
  const total = trip ? (trip.costs.stay ?? 0) + (trip.costs.dining ?? knownMeals) + trip.costs.attractions : 0
  const incomplete = trip && (trip.costs.stay === null || trip.costs.dining === null || trip.days.some(day => day.plan.unknownCosts))
  return <div className="container page stack">
    <PageHeading title={['Plan a Jerusalem stay','خطّط لإقامة في القدس']} description={['Organize up to ten days in Jerusalem, with sightseeing, local food and time to rest.','نظّم ما يصل إلى عشرة أيام في القدس للزيارات والطعام المحلي والاستراحة.']} action={!liveDiscovery && <DemoTag/>}/>
    {action.error && <ErrorState message={action.error}/>}
    {!existing && app.catalogError && <ErrorState message={app.catalogError} retry={app.reloadCatalog}/>}
    {trip ? <div className="stack">
      {trip.plannerSource && <p className="notice">{trip.plannerSource === 'ai' ? t('AI-planned itinerary','خطة مدعومة بالذكاء الاصطناعي') : t('Rules-based itinerary','خطة مبنية على القواعد')}</p>}
      <div className="split-layout">
        <HospitalityResults trip={trip}/>
        <section className="panel stack"><h2>{incomplete ? t('Known cost estimate','تقدير التكاليف المعروفة') : t('Estimated budget','الميزانية التقديرية')}</h2><strong className="big-number">{incomplete && !total ? t('Unavailable','غير متاح') : total + ' ' + t('NIS','شيكل')}</strong>
          <div className="meta"><span>{t('Stay','الإقامة')} {trip.costs.stay ?? t('Unknown','غير معروفة')}</span><span>{t('Dining','الطعام')} {trip.costs.dining ?? t('Unknown','غير معروف')}</span><span>{t('Known attraction costs','تكاليف المعالم المعروفة')} {trip.costs.attractions} {t('NIS','شيكل')}</span></div>
          {total > trip.input.budget && <p className="notice">{t('This estimate exceeds your budget.','هذا التقدير يتجاوز ميزانيتك.')}</p>}
          {incomplete && <p className="notice">{t('Confirm missing prices before budgeting for your trip.','تحقّق من الأسعار الناقصة قبل وضع ميزانية رحلتك.')}</p>}
        </section>
      </div>
      <div className="actions"><button className="button primary" disabled={action.busy} onClick={() => void action.run(() => app.saveTrip(trip),result => { app.notify(t('Trip saved','حُفظت الإقامة')); navigate('/trips/' + result.id) })}>{t('Save trip','احفظ الإقامة')}</button>
        <button className="button outline" onClick={() => { setTrip(undefined); scrollAppToTop() }}>{t('Edit trip','عدّل الإقامة')}</button></div>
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
          <label>{t('Accommodation','الإقامة')}<select value={input.hotel} onChange={event => set('hotel',event.target.value as AccommodationPreference)}>
            {Object.entries(accommodationOptions).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
          </select></label>
          <label>{t('Food preferences','تفضيلات الطعام')}<select value={input.food} onChange={event => set('food',event.target.value as FoodPreference)}>
            {Object.entries(foodOptions).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
          </select></label>
        </div>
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

