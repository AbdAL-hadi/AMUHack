import { useEffect,useState,type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { Camera, CircleHelp, ImagePlus, MapPin, ScanLine, Sparkles, Upload } from 'lucide-react'
import { api } from '../lib/api'
import { liveDiscovery } from '../lib/http'
import { safeUrl } from '../lib/discovery'
import { photo } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp,useLocationFix } from '../lib/state'
import type { HeritageResult,PriceResult,ScanInput,ScanSample } from '../lib/types'
import { DemoTag,ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'

export default function Scanner({ price = false }: { price?:boolean }) {
  const { t,lang } = useLanguage()
  const [input,setInput] = useState<ScanInput>()
  const [preview,setPreview] = useState('')
  const [vision,setVision] = useState<HeritageResult>()
  const [pricing,setPricing] = useState<PriceResult>()
  const action = useAction()
  const app = useApp()
  const gps = useLocationFix()
  const activeStop = app.active?.plan.stops.find(stop=>stop.id===app.active?.currentId)
  const [includeStop,setIncludeStop] = useState(false)
  useEffect(() => {
    if (!input?.file) { setPreview(input?.sample === 'landmark' ? photo('dome') : input?.sample === 'product' ? photo('product') : ''); return }
    const url = URL.createObjectURL(input.file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  },[input])
  function choose(selection?:ScanInput) {
    setInput(selection); setVision(undefined); setPricing(undefined); action.setError('')
  }
  function upload(event:ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5*1024*1024) { action.setError(t('Choose a JPEG, PNG or WebP image up to 5 MB.','اختر صورة JPEG أو PNG أو WebP بحجم لا يتجاوز 5 ميغابايت.')); return }
    choose({ file })
  }
  function analyze() {
    if (!input) return
    if (price) void action.run(() => api.pricing.analyze(input),setPricing)
    else void action.run(() => api.vision.analyze(input,{language:lang,location:gps.status==='ready'?gps.point:undefined,currentPlaceId:includeStop?activeStop?.backendId:undefined}),setVision)
  }
  const Icon = price ? ScanLine : Camera
  const sample:ScanSample = price ? 'product':'landmark'
  return <div className="container page stack">
    <PageHeading title={price ? ['Fair Price Guide','دليل السعر العادل'] : ['Heritage Vision','عدسة التراث']} description={price ? ['Compare an offered price with an available reference range.','قارن السعر المعروض بالنطاق المرجعي المتاح.'] : ['Use your camera or an existing photo to learn about a landmark.','استخدم الكاميرا أو صورة موجودة لمعرفة قصة معلم.']} action={!liveDiscovery && <DemoTag/>}/>
    {price && <Link className="button primary" to="/catalog/fair-prices">{t('Browse published reference prices','تصفّح الأسعار المرجعية المنشورة')}</Link>}
    <div className="split-layout">
      <section className="panel stack">
        <div className={'scan-frame ' + (preview ? 'has-preview':'')}>
          {preview ? <img src={preview} alt={t('Selected image preview','معاينة الصورة المختارة')}/> :
            <><Icon size={40}/><strong>{input?.sample ? t('Demonstration fixture selected','اختيرت عينة تجريبية') : t('Add a photo','أضف صورة')}</strong><span>{t('Images up to 5 MB','صور حتى 5 ميغابايت')}</span></>}
        </div>
        {!liveDiscovery && <p className="notice">{t('Use a labeled sample to preview results. Recognition of uploaded photos requires a connected service.','استخدم عينة معنونة لمعاينة النتائج. يتطلب التعرف على الصور المرفوعة خدمة متصلة.')}</p>}
        <div className="actions">
          <label className="button outline file-button"><Camera size={17}/>{input ? t('Retake','أعد الالتقاط') : t('Take photo','التقط صورة')}<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={upload} disabled={action.busy}/></label>
          <label className="button outline file-button"><Upload size={17}/>{t('Upload photo','ارفع صورة')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={action.busy}/></label>
        </div>
        {liveDiscovery && !price && <div className="stack">
          <button className="button outline" disabled={action.busy || gps.status==='pending'} onClick={gps.locate}><MapPin size={17}/>{gps.status==='ready'?t('Location included','تم تضمين الموقع'):t('Include location for context (optional)','أضف موقعك للسياق (اختياري)')}</button>
          {gps.status==='denied' || gps.status==='unavailable' ? <p>{t('Location unavailable; scan can continue without it.','الموقع غير متاح؛ يمكن متابعة المسح بدونه.')}</p>:null}
          {activeStop?.backendId && <label className="check"><input type="checkbox" checked={includeStop} onChange={event=>setIncludeStop(event.target.checked)} disabled={action.busy}/>{t('Include current stop','أضف المحطة الحالية')}: {t(activeStop.name)}</label>}
        </div>}
        {!liveDiscovery && <div className="chips">{([[sample,t('Use sample photo','استخدم العينة')],['uncertain',t('Uncertain example','مثال غير مؤكد')],['unsupported',t('Unsupported example','مثال غير مدعوم')]] as const).map(([value,label]) =>
          <button className={'chip ' + (input?.sample === value ? 'selected':'')} key={value} aria-pressed={input?.sample === value} disabled={action.busy} onClick={() => choose({ sample:value })}>{label}</button>)}</div>}
        <div className="actions"><button className="button primary" disabled={!input || action.busy} onClick={analyze}><Sparkles size={18}/>{price ? t('Check reference price','تحقق من السعر المرجعي') : t('Analyze photo','حلّل الصورة')}</button>
          {input && <button className="button outline" onClick={() => choose()} disabled={action.busy}>{t('Clear','مسح')}</button>}</div>
        {action.error && <ErrorState message={action.error} retry={input ? analyze : undefined}/>}
      </section>
      <section className="panel stack">{action.busy ? <LoadingState label={t('Checking the image…','جارٍ فحص الصورة…')}/> :
        vision ? <HeritagePanel result={vision} sample={!!input?.sample}/> : pricing ? <PricePanel key={pricing.status} result={pricing}/> :
        <div className="state empty"><ImagePlus/><h3>{t('Results will appear here','ستظهر النتائج هنا')}</h3></div>}</section>
    </div>
  </div>
}

function HeritagePanel({ result,sample }: { result:HeritageResult;sample:boolean }) {
  const { t } = useLanguage()
  const app = useApp()
  const place = result.status === 'identified' ? app.places.find(item => item.id === result.placeId) : undefined
  if (result.status !== 'identified' && !result.subject) return <Uncertain status={result.status} limitation={t(result.limitation)}/>
  const related = result.related ?? []
  return <><span className="mini-label"><MapPin size={15}/>{sample ? t('Sample identification','تعرّف تجريبي') : result.status === 'identified' ? t('Possible identification','تعرّف محتمل') : t('Uncertain identification','تعرّف غير مؤكد')}</span>
    <h2>{result.subject ? t(result.subject) : place ? t(place.name) : t('Landmark details unavailable','تفاصيل المعلم غير متاحة')}</h2>
    {result.category && <p>{result.category}</p>}
    {result.explanation && <p>{t(result.explanation)}</p>}
    {result.significance && <><h3>{t('Cultural significance','الأهمية الثقافية')}</h3><p>{t(result.significance)}</p></>}
    {result.retakeHint && result.status !== 'identified' && <p>{t(result.retakeHint)}</p>}
    {place && <><p>{t(place.intro)}</p><h3>{t('Cultural significance','الأهمية الثقافية')}</h3><p>{t(place.significance)}</p></>}
    <p><strong>{t('Visible text','النص المرئي')}</strong><br/>{result.visibleText ?? t('No transcription available.','لا يوجد نص مستخرج.')}</p>
    <Confidence value={result.confidence}/><p className="notice">{t(result.limitation)}</p>
    {place?.source && <a className="text-link" href={place.source} target="_blank" rel="noreferrer">{t('UNESCO source','مصدر اليونسكو')}</a>}
    {place && <div className="actions"><Link className="button primary" to={'/map?navigate=1&place=' + place.id}>{t('Navigate to landmark','انتقل إلى المعلم')}</Link><button className="button outline" onClick={() => app.setAssistant({ placeId:place.id })}>{t('Ask a follow-up','اطرح سؤالاً متابعاً')}</button></div>}
    {related.length > 0 && <><h3>{t('Related places','أماكن مرتبطة')}</h3><div className="related-grid">{app.places.filter(item => related.includes(item.id)).map(item => <PlaceCard key={item.id} place={item}/>)}</div></>}
  </>
}

function Uncertain({ status,limitation }: { status:'uncertain'|'unsupported'; limitation:string }) {
  const { t } = useLanguage()
  return <><CircleHelp size={28}/><h2>{status === 'uncertain' ? t('Low confidence','ثقة منخفضة') : t('Analysis unavailable','التحليل غير متاح')}</h2><p>{limitation}</p>
    <p>{t('No reliable result is available. Try a clearer view in good light or select a labeled sample.','لا توجد نتيجة موثوقة. جرّب التقاط صورة أوضح بإضاءة جيدة أو اختر عينة معنونة.')}</p></>
}

function Confidence({ value }: { value?:number }) {
  const { t } = useLanguage()
  return <div><strong>{t('Recognition confidence','درجة الثقة بالتعرّف')}</strong>
    {value === undefined ? <p>{t('Unavailable for this sample.','غير متاحة لهذه العينة.')}</p> : <><progress max="100" value={Math.round(value*100)} aria-label={t('Recognition confidence','درجة الثقة')}/><span>{Math.round(value*100)}%</span></>}</div>
}

function PricePanel({ result }: { result:PriceResult }) {
  const { t } = useLanguage()
  const [offered,setOffered] = useState('')
  if (result.status !== 'estimated') return <Uncertain status={result.status} limitation={t(result.limitation)}/>
  const [low,high] = result.range
  const price = Number(offered)
  const comparison = price < low ? t('Below the reference range','أقل من النطاق المرجعي') : price > high ? t('Above the reference range','أعلى من النطاق المرجعي') : t('Within the reference range','ضمن النطاق المرجعي')
  return <><h2>{t(result.product)}</h2>
    <p>{t(result.category)} · {result.size ? t(result.size) : t('Size unknown','الحجم غير معروف')} · {result.brand ?? t('Brand unknown','العلامة غير معروفة')}</p>
    <div className="stats"><div><span>{t('Estimated reference range','النطاق المرجعي التقديري')}</span><strong>{low}–{high} {t('NIS','شيكل')}</strong></div></div>
    <p>{t(result.match)} · {safeUrl(result.sourceUrl) ? <a href={safeUrl(result.sourceUrl)} target="_blank" rel="noreferrer">{t('Published reference','مرجع منشور')}</a> : t(result.source)}{result.date && ' · '+result.date}</p><Confidence value={result.confidence}/>
    {result.referenceConfidence && <p>{t('Reference confidence','ثقة المرجع')}: {result.referenceConfidence}</p>}
    <label>{t('Offered price (NIS)','السعر المعروض (شيكل)')}<input min="0" step="0.01" type="number" value={offered} onChange={event => setOffered(event.target.value)}/></label>
    {offered !== '' && Number.isFinite(price) && price >= 0 && <p className="notice success" role="status">{comparison}</p>}
    <p className="notice">{t(result.limitation)}</p><h3>{t('Polite shopping phrases','عبارات مهذبة للتسوّق')}</h3>
    {result.phrases.map(phrase => <div key={phrase[0]} className="phrase"><span>{phrase[0]}</span><span lang="ar" dir="rtl">{phrase[1]}</span></div>)}
  </>
}

