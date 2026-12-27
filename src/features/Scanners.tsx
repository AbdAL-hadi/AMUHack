import { useEffect,useState,type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { Camera, CircleHelp, ImagePlus, MapPin, ScanLine, Sparkles, Upload } from 'lucide-react'
import { api,demo } from '../lib/api'
import { photo } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp } from '../lib/state'
import type { HeritageResult,PriceResult,ScanInput,ScanSample } from '../lib/types'
import { DemoTag,ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'

export default function Scanner({ price = false }: { price?:boolean }) {
  const { t } = useLanguage()
  const [input,setInput] = useState<ScanInput>()
  const [preview,setPreview] = useState('')
  const [vision,setVision] = useState<HeritageResult>()
  const [pricing,setPricing] = useState<PriceResult>()
  const action = useAction()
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
    if (!file.type.startsWith('image/') || file.size > 15*1024*1024) { action.setError(t('Choose an image under 15 MB.','اختر صورة أقل من 15 ميغابايت.')); return }
    choose({ file })
  }
  function analyze() {
    if (!input) return
    if (price) void action.run(() => api.pricing.analyze(input),setPricing)
    else void action.run(() => api.vision.analyze(input),setVision)
  }
  const Icon = price ? ScanLine : Camera
  const sample:ScanSample = price ? 'product':'landmark'
  return <div className="container page stack">
    <PageHeading title={price ? ['Fair Price Guide','دليل السعر العادل'] : ['Heritage Vision','عدسة التراث']} description={price ? ['Compare an offered price with an available reference range.','قارن السعر المعروض بالنطاق المرجعي المتاح.'] : ['Use your camera or an existing photo to learn about a landmark.','استخدم الكاميرا أو صورة موجودة لمعرفة قصة معلم.']} action={demo && <DemoTag/>}/>
    {price && <Link className="button primary" to="/catalog/fair-prices">{t('Browse published reference prices','تصفّح الأسعار المرجعية المنشورة')}</Link>}
    <div className="split-layout">
      <section className="panel stack">
        <div className={'scan-frame ' + (preview ? 'has-preview':'')}>
          {preview ? <img src={preview} alt={t('Selected image preview','معاينة الصورة المختارة')}/> :
            <><Icon size={40}/><strong>{input?.sample ? t('Demonstration fixture selected','اختيرت عينة تجريبية') : t('Add a photo','أضف صورة')}</strong><span>{t('Images up to 15 MB','صور حتى 15 ميغابايت')}</span></>}
        </div>
        {demo && <p className="notice">{t('Use a labeled sample to preview results. Recognition of uploaded photos requires a connected service.','استخدم عينة معنونة لمعاينة النتائج. يتطلب التعرف على الصور المرفوعة خدمة متصلة.')}</p>}
        <div className="actions">
          <label className="button outline file-button"><Camera size={17}/>{input ? t('Retake','أعد الالتقاط') : t('Take photo','التقط صورة')}<input type="file" accept="image/*" capture="environment" onChange={upload} disabled={action.busy}/></label>
          <label className="button outline file-button"><Upload size={17}/>{t('Upload photo','ارفع صورة')}<input type="file" accept="image/*" onChange={upload} disabled={action.busy}/></label>
        </div>
        {demo && <div className="chips">{([[sample,t('Use sample photo','استخدم العينة')],['uncertain',t('Uncertain example','مثال غير مؤكد')],['unsupported',t('Unsupported example','مثال غير مدعوم')]] as const).map(([value,label]) =>
          <button className={'chip ' + (input?.sample === value ? 'selected':'')} key={value} aria-pressed={input?.sample === value} disabled={action.busy} onClick={() => choose({ sample:value })}>{label}</button>)}</div>}
        <div className="actions"><button className="button primary" disabled={!input || action.busy} onClick={analyze}><Sparkles size={18}/>{price ? t('Check reference price','تحقق من السعر المرجعي') : t('Analyze photo','حلّل الصورة')}</button>
          {input && <button className="button outline" onClick={() => choose()} disabled={action.busy}>{t('Clear','مسح')}</button>}</div>
        {action.error && <ErrorState message={action.error} retry={input ? analyze : undefined}/>}
      </section>
      <section className="panel stack">{action.busy ? <LoadingState label={t('Checking the image…','جارٍ فحص الصورة…')}/> :
        vision ? <HeritagePanel result={vision}/> : pricing ? <PricePanel key={pricing.status} result={pricing}/> :
        <div className="state empty"><ImagePlus/><h3>{t('Results will appear here','ستظهر النتائج هنا')}</h3></div>}</section>
    </div>
  </div>
}

function HeritagePanel({ result }: { result:HeritageResult }) {
  const { t } = useLanguage()
  const app = useApp()
  const place = result.status === 'identified' ? app.places.find(item => item.id === result.placeId) : undefined
  if (result.status !== 'identified') return <Uncertain status={result.status} limitation={t(result.limitation)}/>
  return <><span className="mini-label"><MapPin size={15}/>{demo ? t('Sample identification','تعرّف تجريبي') : t('Identified landmark','المعلم المُحدّد')}</span>
    <h2>{place ? t(place.name) : t('Landmark details unavailable','تفاصيل المعلم غير متاحة')}</h2>
    {place && <><p>{t(place.intro)}</p><h3>{t('Cultural significance','الأهمية الثقافية')}</h3><p>{t(place.significance)}</p></>}
    <p><strong>{t('Visible text','النص المرئي')}</strong><br/>{result.visibleText ?? t('No transcription available.','لا يوجد نص مستخرج.')}</p>
    <Confidence value={result.confidence}/><p className="notice">{t(result.limitation)}</p>
    {place?.source && <a className="text-link" href={place.source} target="_blank" rel="noreferrer">{t('UNESCO source','مصدر اليونسكو')}</a>}
    {place && <div className="actions"><Link className="button primary" to={'/map?navigate=1&place=' + place.id}>{t('Navigate to landmark','انتقل إلى المعلم')}</Link><button className="button outline" onClick={() => app.setAssistant({ placeId:place.id })}>{t('Ask a follow-up','اطرح سؤالاً متابعاً')}</button></div>}
    {result.related.length > 0 && <><h3>{t('Related places','أماكن مرتبطة')}</h3><div className="related-grid">{app.places.filter(item => result.related.includes(item.id)).map(item => <PlaceCard key={item.id} place={item}/>)}</div></>}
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
    <p>{t(result.match)} · {t(result.source)} · {result.date}</p><Confidence value={result.confidence}/>
    <label>{t('Offered price (NIS)','السعر المعروض (شيكل)')}<input min="0" step="0.01" type="number" value={offered} onChange={event => setOffered(event.target.value)}/></label>
    {offered !== '' && Number.isFinite(price) && price >= 0 && <p className="notice success" role="status">{comparison}</p>}
    <p className="notice">{t(result.limitation)}</p><h3>{t('Polite shopping phrases','عبارات مهذبة للتسوّق')}</h3>
    {result.phrases.map(phrase => <div key={phrase[0]} className="phrase"><span>{phrase[0]}</span><span lang="ar" dir="rtl">{phrase[1]}</span></div>)}
  </>
}
