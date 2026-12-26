import { useEffect,useRef,useState } from 'react'
import { ArrowLeftRight,Copy,Mic,Volume2 } from 'lucide-react'
import { api,demo,phraseGroups,phrases } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp } from '../lib/state'
import type { Lang } from '../lib/types'
import { DemoTag,ErrorState,PageHeading } from '../components/ui'

interface Recognition {
  lang:string
  onresult:((event:{ results:ArrayLike<ArrayLike<{transcript:string}>> })=>void) | null
  onerror:(()=>void) | null
  onend:(()=>void) | null
  start:()=>void
  abort:()=>void
}
type SpeechWindow = Window & { SpeechRecognition?:new()=>Recognition; webkitSpeechRecognition?:new()=>Recognition }

export default function Translation() {
  const { t } = useLanguage()
  const app = useApp()
  const action = useAction()
  const [source,setSource] = useState<Lang>('en')
  const [original,setOriginal] = useState('')
  const [translation,setTranslation] = useState('')
  const [listening,setListening] = useState<Lang>()
  const recognition = useRef<Recognition | undefined>(undefined)
  const target:Lang = source === 'en' ? 'ar' : 'en'
  useEffect(() => () => recognition.current?.abort(),[])
  function translate(text:string,from:Lang,to:Lang) {
    if (!text.trim()) return
    setTranslation('')
    void action.run(() => api.translation.translate(text,from,to),setTranslation)
  }
  function speak(language:Lang) {
    const speechWindow = window as SpeechWindow
    const Recognizer = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognizer) { action.setError(t('Speech input is unavailable in this browser. You can type instead.','الإدخال الصوتي غير متاح في هذا المتصفح. يمكنك الكتابة.')); return }
    try {
      const speech = new Recognizer()
      recognition.current = speech
      speech.lang = language === 'ar' ? 'ar-PS' : 'en-US'
      speech.onresult = event => {
        const text = event.results[0][0].transcript
        setSource(language); setOriginal(text); translate(text,language,language === 'ar' ? 'en':'ar')
      }
      speech.onerror = () => { action.setError(t('Speech input failed. Check microphone permission.','فشل الإدخال الصوتي. تحقّق من إذن الميكروفون.')); setListening(undefined) }
      speech.onend = () => setListening(undefined)
      speech.start(); setListening(language)
    } catch { action.setError(t('Speech input could not start.','تعذّر بدء الإدخال الصوتي.')) }
  }
  function play() {
    if (!translation || !('speechSynthesis' in window)) { action.setError(t('Audio playback is unavailable.','تشغيل الصوت غير متاح.')); return }
    const utterance = new SpeechSynthesisUtterance(translation)
    utterance.lang = target
    utterance.onerror = () => action.setError(t('Device voice playback failed.','فشل تشغيل صوت الجهاز.'))
    window.speechSynthesis.speak(utterance)
  }
  function swap() {
    setSource(target); setOriginal(translation); setTranslation(original); action.setError('')
  }
  return <div className="container page stack">
    <PageHeading title={['Live translation','الترجمة الفورية']} description={['Find the right words for directions, cafés, markets and everyday conversations.','اعثر على العبارات المناسبة للاتجاهات والمقاهي والأسواق والمحادثات اليومية.']} action={demo && <DemoTag/>}/>
    {demo && <p className="notice">{t('The demo translates the phrases below. Free-form translation needs a backend; speech input uses your browser when supported.','تترجم النسخة التجريبية العبارات أدناه. تتطلب الترجمة المفتوحة خدمة خلفية، ويعتمد الإدخال الصوتي على دعم المتصفح.')}</p>}
    <div className="panel stack"><div className="row wrap"><label>{t('From','من')}<select value={source} onChange={event => {
      const next = event.target.value as Lang
      if (next !== source) swap()
    }}><option value="en">English</option><option value="ar">العربية</option></select></label>
    <button className="icon-button" onClick={swap} disabled={action.busy} aria-label={t('Swap languages','بدّل اللغتين')}><ArrowLeftRight size={19}/></button>
    <label>{t('To','إلى')}<select value={target} onChange={event => { if (event.target.value !== target) swap() }}><option value="en">English</option><option value="ar">العربية</option></select></label></div>
    <div className="form-grid"><div className="stack"><label>{t('Original text','النص الأصلي')}<textarea dir="auto" value={original} onChange={event => setOriginal(event.target.value)}/></label>
      <button className="button outline" disabled={!!listening || action.busy} onClick={() => speak(source)}><Mic size={17}/>{listening === source ? t('Listening…','جارٍ الاستماع…') : t('Speak in source language','تحدث باللغة الأصلية')}</button></div>
      <div className="stack"><label>{t('Translation','الترجمة')}<textarea aria-label={t('Translation','الترجمة')} dir="auto" value={translation} readOnly aria-live="polite"/></label>
      <button className="button outline" disabled={!!listening || action.busy} onClick={() => speak(target)}><Mic size={17}/>{listening === target ? t('Listening…','جارٍ الاستماع…') : t('Speak in target language','تحدث باللغة الأخرى')}</button></div></div>
    <div className="actions"><button className="button primary" disabled={!original.trim() || action.busy} onClick={() => translate(original,source,target)}>{action.busy ? t('Translating…','جارٍ الترجمة…') : t('Translate','ترجم')}</button>
      <button className="button outline" disabled={!translation} onClick={play}><Volume2 size={17}/>{t('Play translation','شغّل الترجمة')}</button>
      <button className="button outline" disabled={!translation} onClick={() => void action.run(() => navigator.clipboard.writeText(translation),() => app.notify(t('Translation copied','نُسخت الترجمة')))}><Copy size={17}/>{t('Copy','نسخ')}</button></div>
    {action.error && <ErrorState message={action.error}/>}</div>
    <h2>{t('Common phrases','عبارات شائعة')}</h2><div className="related-grid">{Object.entries(phraseGroups).map(([key,label]) => <section className="panel stack" key={key}><h3>{label[source === 'ar' ? 1:0]}</h3>
      {phrases.filter(phrase => phrase.group === key).map(phrase => <button className="phrase" key={phrase.en} onClick={() => { action.setError(''); setOriginal(phrase[source]); setTranslation(phrase[target]) }}><span>{phrase.en}</span><span lang="ar" dir="rtl">{phrase.ar}</span></button>)}</section>)}</div>
  </div>
}
