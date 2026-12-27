import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Check, LocateFixed, MapPin, Sparkles } from 'lucide-react'
import { api } from '../lib/api'
import { categories, curated, curatedStops } from '../lib/catalog'
import { defaults, makePlan } from '../lib/planner'
import { liveDiscovery } from '../lib/http'
import { useApp, useAction, useLocationFix } from '../lib/state'
import { useLanguage } from '../lib/i18n'
import type { Category, DiscoveredPlace, Journey, Local, Place, Plan, Preferences } from '../lib/types'
import { DemoTag, EmptyState, ErrorState, LoadingState, PageHeading, PlanStats, scrollAppToTop } from '../components/ui'
import MapView from '../components/MapView'

export function InterestPicker({ values, onChange }: { values:Category[]; onChange:(values:Category[])=>void }) {
  const { t } = useLanguage()
  return <div className="chips">{(Object.keys(categories) as Category[]).filter(key => key !== 'hotel').map(key =>
    <button type="button" className={'chip ' + (values.includes(key) ? 'selected':'')} aria-pressed={values.includes(key)} key={key}
      onClick={() => onChange(values.includes(key) ? values.filter(value => value !== key) : [...values,key])}>{t(categories[key])}</button>)}</div>
}
export function PlaceOptions({ places }: { places:DiscoveredPlace[] }) {
  const { t } = useLanguage()
  return <>{places.map(place => <option key={place.id} value={place.id}>{t(place.name)}</option>)}</>
}
export function accessLabel(place:DiscoveredPlace):Local {
  return place.access === 'step-free' ? place.backendId ? ['Step-free access','دون درجات'] : ['Step-free in demo data','دون درجات وفق البيانات التجريبية'] :
    place.access === 'uneven' ? ['Uneven surfaces or steps','أسطح غير مستوية أو درجات'] : ['Accessibility unverified','إمكانية الوصول غير مؤكدة']
}
export function StopList({ stops, preferences }: { stops: Place[]; preferences?:Preferences }) {
  const { t } = useLanguage()
  return <ol className="stop-list">{stops.map((stop,index) => <li key={stop.id}>
    <span className="stop-number">{index+1}</span><div><Link to={'/places/' + stop.id}><strong>{t(stop.name)}</strong></Link>
      <p>{stop.minutes} {t('min','دقيقة')} · {t(accessLabel(stop))}</p>
      {preferences?.detail !== 'short' && <p>{t(stop.intro)}</p>}
      {preferences?.detail === 'detailed' && <p>{t(stop.significance)}</p>}</div>
  </li>)}</ol>
}
const steps:Local[] = [['Starting point','نقطة الانطلاق'],['Trip preferences','تفضيلات الرحلة'],['Walking and accessibility','المشي وإمكانية الوصول'],['Guide preferences','تفضيلات الدليل']]

export default function JourneyBuilder() {
  const { t,lang } = useLanguage()
  const { id,curatedId } = useParams()
  const [query] = useSearchParams()
  const app = useApp()
  const existing = app.journeys.find(journey => journey.id === id)
  const curatedItem = curated.find(item => item.id === curatedId)
  if (app.catalogLoading) return <LoadingState/>
  if (app.catalogError) return <div className="container page"><ErrorState message={app.catalogError} retry={app.reloadCatalog}/></div>
  if (!app.walkingPlaces.some(place => !place.categories.includes('hotel'))) {
    return <div className="container page"><EmptyState title={['No Jerusalem walking stops are available','لا توجد محطات مشي متاحة في القدس']}/></div>
  }
  if ((id || curatedId) && app.loading) return <LoadingState/>
  if ((id && !existing) || (curatedId && !curatedItem)) return <div className="container page"><ErrorState message={app.error || t('Journey unavailable.','الرحلة غير متاحة.')} retry={app.retry}/></div>
  const origin = query.get('from')
  const start = app.walkingPlaces.find(place => place.id === (origin ?? 'gate')) ?? app.walkingPlaces.find(place => !place.categories.includes('hotel'))!
  const initial = existing?.preferences ?? { ...defaults(), language:lang,startId:start.id,
    ...(curatedItem ? { interests:[curatedItem.theme],startId:curatedStops(curatedItem,app.walkingPlaces,liveDiscovery)[0]?.id ?? start.id } : {}) }
  return <Wizard key={id ?? curatedId ?? origin ?? 'new'} initial={initial} existing={existing} curatedItem={curatedItem}/>
}

function Wizard({ initial,existing,curatedItem }: { initial:Preferences; existing?:Journey; curatedItem?:typeof curated[number] }) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const app = useApp()
  const gps = useLocationFix()
  const action = useAction()
  const [form,setForm] = useState(initial)
  const [step,setStep] = useState(0)
  const [result,setResult] = useState<Plan>()
  const available = app.walkingPlaces.filter(place => !place.categories.includes('hotel'))
  const [journeyId] = useState(() => existing?.id ?? crypto.randomUUID())
  const [alternate,setAlternate] = useState(false)
  useEffect(() => {
    if (curatedItem) {
      const stops = curatedStops(curatedItem,app.walkingPlaces,liveDiscovery)
      if (stops.length) setResult(makePlan(stops,initial,curatedItem.description))
    }
  },[curatedItem,app.walkingPlaces])
  useEffect(() => { if (gps.point) setForm(value => ({ ...value,startPoint:gps.point })) },[gps.point])
  const set = <K extends keyof Preferences>(key:K,value:Preferences[K]) => setForm(current => ({ ...current,[key]:value }))
  const title:Local = existing?.title ?? curatedItem?.title ?? ['Your Jerusalem day','يومك في القدس']
  async function generate(isAlternate = false) {
    await action.run(() => api.ai.plan(form,isAlternate,app.walkingPlaces),plan => { setResult(plan); setAlternate(isAlternate); scrollAppToTop() })
  }
  function next(event:FormEvent) {
    event.preventDefault()
    action.setError('')
    if (step === 0 && form.startMode !== 'landmark' && !form.startPoint) {
      action.setError(t('Choose a map point or wait for your location.','حدد نقطة على الخريطة أو انتظر تحديد موقعك.')); return
    }
    if (step < 3) { setStep(step+1); scrollAppToTop(); return }
    void generate()
  }
  function save(start:boolean) {
    if (!result) return
    const visited = existing?.visited ?? []
    const skipped = existing?.skipped ?? []
    const completedStops = existing?.plan.stops.filter(stop => visited.includes(stop.id) || skipped.includes(stop.id)) ?? []
    const itinerary = completedStops.length ? { ...result,stops:[...completedStops,...result.stops.filter(stop => !completedStops.some(done => done.id === stop.id))] } : result
    void action.run(() => app.saveJourney({ id:journeyId,title,preferences:form,plan:itinerary,
      status:start ? 'active' : existing?.status ?? 'planned',visited,skipped }), final => {
      app.notify(start ? t('Journey started','بدأت الرحلة') : t('Journey saved','حُفظت الرحلة'))
      navigate('/journeys/' + final.id)
    })
  }
  return <div className="container page">
    <Link className="back-link" to="/journeys"><ArrowLeft size={17} className="directional"/>{t('My journeys','رحلاتي')}</Link>
    <PageHeading title={result ? title : ['Create a day journey','أنشئ رحلة ليوم واحد']}
      description={result ? result.explanation : ['Build a Jerusalem itinerary around your time and interests.','خطّط ليوم في القدس وفق وقتك واهتماماتك.']}
      action={!liveDiscovery && <DemoTag/>}/>
    {app.catalogError && <ErrorState message={app.catalogError} retry={app.reloadCatalog}/>}
    {action.error && <ErrorState message={action.error} retry={!result && step === 3 ? () => void generate() : undefined}/>}
    {action.busy && !result ? <LoadingState label={t('Building your itinerary…','جارٍ إعداد مسارك…')}/> : result ? <div className="split-layout">
      <section className="panel stack">
        <PlanStats plan={result}/>
        {result.recommendationSource && <p className="notice">{result.recommendationSource === 'ai' ? t('AI-ranked route','مسار رتّبه الذكاء الاصطناعي') : t('Rules-based route','مسار مبني على القواعد')}</p>}
        {!!result.unknownCosts && <p className="notice">{result.unknownCosts} {t('stops have unverified prices. Final costs may be higher.','محطات بأسعار غير مؤكدة، وقد ترتفع التكلفة النهائية.')}</p>}
        <h2>{t('Recommended stops','المحطات المقترحة')}</h2><StopList stops={result.stops} preferences={form}/>
        <div className="actions"><button className="button primary" disabled={action.busy} onClick={() => save(true)}>{t('Start journey','ابدأ الرحلة')}<ArrowRight size={17} className="directional"/></button>
        <button className="button outline" disabled={action.busy} onClick={() => save(false)}>{t('Save journey','احفظ الرحلة')}</button>
        <button className="button outline" onClick={() => { setResult(undefined); setStep(0) }}>{t('Edit preferences','تعديل التفضيلات')}</button>
        <button className="button outline" disabled={action.busy} onClick={() => void generate(!alternate)}>{action.busy ? t('Working…','جارٍ التنفيذ…') : alternate ? t('Preferred route','المسار المفضّل') : t('Alternative route','مسار بديل')}</button></div>
      </section>
      <MapView places={result.stops} route={result.geometry} numbered illustrative={result.routeKind === 'illustrative'} height={440}/>
    </div> : <>
      <ol className="steps" aria-label={t('Planning steps','خطوات التخطيط')}>{steps.map((label,index) => <li key={label[0]} aria-current={step === index ? 'step' : undefined} className={step >= index ? 'current' : ''}><span>{step > index ? <Check size={16}/> : index+1}</span><strong>{t(label)}</strong></li>)}</ol>
      <form className="panel form-panel stack" onSubmit={next}>
        <h2>{t(steps[step])}</h2>
        {step === 0 && <>
          <div className="chips">
            {([['landmark','Landmark','معلم'],['gps','Current location','الموقع الحالي'],['map','Choose on map','حدد على الخريطة']] as const).map(([value,en,ar]) =>
              <button type="button" className={'chip ' + (form.startMode === value ? 'selected':'')} aria-pressed={form.startMode === value} key={value} onClick={() => {
                if (form.startMode !== value) setForm(current => ({ ...current,startMode:value,startPoint:undefined }))
                if (value === 'gps') gps.locate()
              }}>{value === 'gps' ? <LocateFixed size={16}/> : <MapPin size={16}/>} {t(en,ar)}</button>)}
          </div>
          {form.startMode === 'landmark' && <label>{t('Starting landmark','معلم الانطلاق')}<select required value={form.startId} onChange={event => set('startId',event.target.value)}><PlaceOptions places={available}/></select></label>}
          {form.startMode === 'gps' && <p className="notice">{gps.status === 'pending' ? t('Waiting for GPS permission…','بانتظار إذن تحديد الموقع…') : form.startPoint ? t('Location selected','تم تحديد الموقع') : t('Location is unavailable. You can choose a landmark or a map point.','الموقع غير متاح. يمكنك اختيار معلم أو نقطة على الخريطة.')}</p>}
          {form.startMode === 'map' && <><MapView picked={form.startPoint} onPick={point => set('startPoint',point)} height={260}/>
          <div className="form-grid"><label>{t('Latitude','خط العرض')}<input type="number" step="any" min="-90" max="90" value={form.startPoint?.[0] ?? ''} placeholder="31.78" onChange={event => set('startPoint',[Number(event.target.value),form.startPoint?.[1] ?? 35.23])}/></label>
          <label>{t('Longitude','خط الطول')}<input type="number" step="any" min="-180" max="180" value={form.startPoint?.[1] ?? ''} placeholder="35.23" onChange={event => set('startPoint',[form.startPoint?.[0] ?? 31.78,Number(event.target.value)])}/></label></div></>}
          <label>{t('Final destination (optional)','الوجهة النهائية (اختياري)')}<select value={form.endId} onChange={event => set('endId',event.target.value)}><option value="">{t('No preference','لا تفضيل')}</option><PlaceOptions places={available}/></select></label>
        </>}
        {step === 1 && <>
          <div className="form-grid">
            <label>{t('Available time (minutes)','الوقت المتاح (بالدقائق)')}<input type="number" min="15" max="720" required value={form.minutes} onChange={event => set('minutes',Number(event.target.value))}/></label>
            <label>{t('Budget (NIS, total)','الميزانية الإجمالية (شيكل)')}<input type="number" required min="0" value={form.budget} onChange={event => set('budget',Number(event.target.value))}/></label>
            <label>{t('Visit date','تاريخ الزيارة')}<input type="date" required value={form.date} onChange={event => set('date',event.target.value)}/></label>
            <label>{t('Start time','وقت الانطلاق')}<input type="time" required value={form.time} onChange={event => set('time',event.target.value)}/></label>
            <label>{t('Visitors','عدد الزوار')}<input type="number" required min="1" max="40" value={form.group} onChange={event => set('group',Number(event.target.value))}/></label>
          </div><fieldset><legend>{t('Interests','الاهتمامات')}</legend><InterestPicker values={form.interests} onChange={values => set('interests',values)}/></fieldset>
        </>}
        {step === 2 && <>
          <div className="form-grid"><label>{t('Walking pace','وتيرة المشي')}<select aria-label={t('Walking pace','وتيرة المشي')} value={form.pace} onChange={event => set('pace',event.target.value as Preferences['pace'])}>
            <option value="relaxed">{t('Relaxed','هادئة')}</option><option value="balanced">{t('Balanced','متوازنة')}</option><option value="intensive">{t('Intensive','مكثّفة')}</option></select></label>
          <label>{t('Maximum walking distance (km)','أقصى مسافة مشي (كم)')}<input type="number" min="0" max="30" step="0.1" required value={form.distance} onChange={event => set('distance',Number(event.target.value))}/></label></div>
          {([['wheelchair','Wheelchair access','إمكانية الوصول بالكرسي المتحرك'],['family','Family-friendly places','أماكن مناسبة للعائلات'],['rests','Include rest opportunities','توفير فرص للاستراحة']] as const).map(([key,en,ar]) => <label className="check" key={key}><input type="checkbox" checked={form[key]} onChange={event => set(key,event.target.checked)}/>{t(en,ar)}</label>)}
        </>}
        {step === 3 && <><div className="form-grid">
          <label>{t('Guide language','لغة الدليل')}<select value={form.language} onChange={event => set('language',event.target.value as Preferences['language'])}><option value="en">English</option><option value="ar">العربية</option></select></label>
          <label>{t('Explanation length','طول الشرح')}<select value={form.detail} onChange={event => set('detail',event.target.value as Preferences['detail'])}><option value="short">{t('Short','مختصر')}</option><option value="standard">{t('Standard','عادي')}</option><option value="detailed">{t('Detailed','مفصّل')}</option></select></label>
          </div><label className="check"><input type="checkbox" checked={form.audio} onChange={event => set('audio',event.target.checked)}/>{t('Audio guidance','الإرشاد الصوتي')}</label>
          <label className="check"><input type="checkbox" checked={form.visual} onChange={event => set('visual',event.target.checked)}/>{t('Large text at stops','تكبير النص في المحطات')}</label>
          <div className="notice"><CalendarDays size={17}/>{form.date} · {form.time} · {form.minutes} {t('min','دقيقة')} · {form.budget} {t('NIS','شيكل')}</div></>}
        <div className="form-actions"><button className="button outline" type="button" disabled={step === 0} onClick={() => { action.setError(''); setStep(step-1) }}>{t('Back','السابق')}</button>
          <button className="button primary" disabled={app.catalogLoading}>{step === 3 ? <><Sparkles size={18}/>{t('Generate itinerary','أنشئ مسار الرحلة')}</> : <>{t('Continue','متابعة')}<ArrowRight size={17} className="directional"/></>}</button></div>
      </form>
    </>}
  </div>
}

