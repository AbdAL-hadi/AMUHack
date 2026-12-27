import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowUpRight, Bookmark, ChevronRight, Clock3, Compass, Footprints, Landmark, LoaderCircle, MapPin, Play, X } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import { categories } from '../lib/catalog'
import { useAction, useApp } from '../lib/state'
import type { DiscoveredPlace, Journey, Local, Plan, SourceLink } from '../lib/types'

export function scrollAppToTop() {
  document.getElementById('app-scroll')?.scrollTo(0,0)
}

export function PageHeading({ title, description, action }: { title:Local; description?:Local; action?:ReactNode }) {
  const { t } = useLanguage()
  return <header className="page-heading"><div><h1>{t(title)}</h1>{description && <p>{t(description)}</p>}</div>{action}</header>
}
export function SectionHeading({ title, description, to, link }: { title:Local; description?:Local; to?:string; link?:Local }) {
  const { t } = useLanguage()
  return <div className="section-heading"><div><h2>{t(title)}</h2>{description && <p>{t(description)}</p>}</div>
    {to && link && <Link className="text-link" to={to}>{t(link)}<ChevronRight size={17} className="directional" /></Link>}</div>
}
export function LoadingState({ label }: { label?:string }) {
  const { t } = useLanguage()
  return <div className="state" role="status"><LoaderCircle className="spin" />{label ?? t('Loading…','جارٍ التحميل…')}</div>
}
export function EmptyState({ title, children }: { title:Local; children?:ReactNode }) {
  const { t } = useLanguage()
  return <div className="state empty"><Compass /><h3>{t(title)}</h3>{children}</div>
}
export function ErrorState({ message, retry }: { message:string; retry?:() => void }) {
  const { t,lang } = useLanguage()
  return <div className="notice error" role="alert"><AlertCircle size={18}/><span>{lang === 'ar' && /[a-z]{3}/i.test(message) ? 'تعذّر إكمال الطلب.' : message}</span>{retry && <button className="text-link" onClick={retry}>{t('Retry','إعادة المحاولة')}</button>}</div>
}

export function Modal({ title, children, onClose, sheet = false, expanded = false }: { title:string; children:ReactNode; onClose:() => void; sheet?:boolean; expanded?:boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  },[])
  return <dialog ref={dialog} aria-label={title} className={['dialog',sheet ? 'sheet':'',expanded ? 'dialog-expanded':''].join(' ')}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === dialog.current) onClose() }}>
    <div className="dialog-body"><header className="dialog-head"><h2>{title}</h2><CloseButton onClick={onClose}/></header>{children}</div>
  </dialog>
}
export function CloseButton({ onClick }: { onClick:()=>void }) {
  const { t } = useLanguage()
  return <button type="button" className="icon-button" aria-label={t('Close','إغلاق')} onClick={onClick}><X size={20}/></button>
}
export function BottomSheet(props: Omit<Parameters<typeof Modal>[0],'sheet' | 'expanded'>) { return <Modal {...props} sheet/> }

export function DemoTag() {
  const { t } = useLanguage()
  return <span className="demo-tag">{t('Demo mode','وضع تجريبي')}</span>
}

export function SourceLinks({ sources }: { sources:SourceLink[] }) {
  const { t } = useLanguage()
  if (!sources.length) return null
  return <div className="stack source-list">
    <strong>{t('Sources','المصادر')}</strong>
    <ul>{sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" className="text-link">
      {source.title || new URL(source.url).hostname}<ArrowUpRight size={14}/></a>{source.note && <p>{source.note}</p>}</li>)}</ul>
  </div>
}

export function PlaceCard({ place }: { place:DiscoveredPlace }) {
  const { t } = useLanguage()
  const app = useApp()
  const action = useAction()
  const saved = app.saved.includes(place.id)
  return <article className="photo-card">
    <Link className="card-photo" to={'/places/' + place.id} aria-label={t(place.name)}>
      {place.photo ? <img src={place.photo} alt="" loading="lazy"/> : <div className="place-photo-placeholder"><Landmark size={34}/></div>}
      {place.categories[0] && <span className="photo-label">{t(categories[place.categories[0]])}</span>}
    </Link>
    <button className={'bookmark ' + (saved ? 'saved' : '')} aria-label={saved ? t('Remove saved place','إزالة المكان المحفوظ') : t('Save place','حفظ المكان')}
      aria-pressed={saved} disabled={action.busy} onClick={() => void action.run(() => app.savePlace(place.id), () => app.notify(saved ? t('Place removed','أزيل المكان') : t('Place saved','حُفظ المكان')))}><Bookmark size={17}/></button>
    <div className="card-body"><Link to={'/places/' + place.id}><h3>{t(place.name)}</h3></Link>
      {t(place.neighborhood) && <p className="location"><MapPin size={14}/>{t(place.neighborhood)}</p>}
      {place.dataMode === 'demo' && <span className="mini-label">{t('Demo listing','مكان تجريبي')}</span>}
      {action.error && <ErrorState message={action.error}/>}</div>
  </article>
}

export function JourneyCard({ journey }: { journey:Journey }) {
  const { t } = useLanguage()
  const { visited, skipped, plan } = journey
  return <article className="photo-card">
    <Link className="card-photo" to={'/journeys/' + journey.id}><img src={plan.stops[0]?.photo ?? '/photos/outlook.jpg'} alt="" loading="lazy"/><span className="photo-label">{t(journey.title)}</span></Link>
    <div className="card-body"><Link to={'/journeys/' + journey.id}><h3>{t(journey.title)}</h3></Link>
      <div className="meta"><span><Clock3 size={15}/>{plan.minutes} {t('min','دقيقة')}</span><span><Footprints size={15}/>{plan.km} {t('km','كم')}</span></div>
      {(journey.status === 'active' || journey.status === 'completed') && <progress max={Math.max(plan.stops.length,1)} value={visited.length+skipped.length} aria-label={t('Journey progress','تقدّم الرحلة')}/>}
      <Link to={'/journeys/' + journey.id} className="text-link">{journey.status === 'active' ? t('Resume journey','متابعة الرحلة') : t('View journey','عرض الرحلة')}<ArrowUpRight size={15}/></Link>
    </div>
  </article>
}
export function PlanStats({ plan }: { plan:Plan }) {
  const { t } = useLanguage()
  return <div className="stats">
    <div><span>{t('Est. duration','المدة التقديرية')}</span><strong>{plan.minutes} {t('min','دقيقة')}</strong></div>
    <div><span>{t('Est. distance','المسافة التقديرية')}</span><strong>{plan.km} {t('km','كم')}</strong></div>
    <div><span>{t('Known est. cost','التكلفة التقديرية المعروفة')}</span>
      <strong>{plan.unknownCosts > 0 && plan.cost === 0 ? t('Unavailable','غير متاحة') : plan.cost + ' ' + t('NIS','شيكل')}</strong>
      {plan.unknownCosts > 0 && <span>{plan.unknownCosts} {t('unpriced stops','محطات بلا سعر')}</span>}
    </div>
  </div>
}

export function AudioPlayer({ text, media }: { text?:string; media?:string }) {
  const { t,lang } = useLanguage()
  const [playing,setPlaying] = useState(false)
  const [progress,setProgress] = useState(0)
  const [rate,setRate] = useState(1)
  const [error,setError] = useState('')
  const voice = useRef<SpeechSynthesisUtterance | null>(null)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => () => { if (voice.current && 'speechSynthesis' in window) window.speechSynthesis.cancel() },[text,lang])
  function toggle() {
    if (!text || !('speechSynthesis' in window)) { setError(t('Device narration is unavailable.','السرد الصوتي غير متاح على هذا الجهاز.')); return }
    if (playing) { window.speechSynthesis.pause(); setPlaying(false); return }
    if (voice.current && window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPlaying(true); return }
    const utterance = new SpeechSynthesisUtterance(text)
    voice.current = utterance
    utterance.lang = lang === 'ar' ? 'ar' : 'en'
    utterance.rate = rate
    utterance.onboundary = event => setProgress(Math.round(event.charIndex / text.length * 100))
    utterance.onend = () => { setPlaying(false); setProgress(100); voice.current = null }
    utterance.onerror = event => {
      setPlaying(false); voice.current = null
      if (event.error !== 'canceled' && event.error !== 'interrupted') setError(t('No device voice could play this guide.','تعذّر تشغيل هذا الدليل الصوتي.'))
    }
    setError(''); setProgress(0); setPlaying(true); window.speechSynthesis.speak(utterance)
  }
  return <div className="audio-player">
    {media ? <audio ref={audio} controls preload="none" src={media}/> : <><button className="icon-button primary" onClick={toggle} aria-label={playing ? t('Pause guide','إيقاف الدليل مؤقتاً') : t('Play guide','تشغيل الدليل')}><Play size={17}/></button>
    <div><strong>{t('Audio guide','دليل صوتي')}</strong><progress max="100" value={progress} aria-label={t('Audio progress','تقدّم الصوت')}/></div></>}
    <label className="speed"><span className="sr-only">{t('Playback speed','سرعة التشغيل')}</span><select value={rate} onChange={event => {
      const value = Number(event.target.value); setRate(value)
      if (audio.current) audio.current.playbackRate = value
      if (voice.current) { window.speechSynthesis.cancel(); voice.current = null; setPlaying(false); setProgress(0) }
    }}>{[0.75,1,1.25,1.5,2].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
    {error && <ErrorState message={error}/>}
  </div>
}
