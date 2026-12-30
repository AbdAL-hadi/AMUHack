import { useEffect,useRef,useState } from 'react'
import { ArrowLeftRight,Copy,Mic,Volume2 } from 'lucide-react'
import { phraseGroups,phrases } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp } from '../lib/state'
import type { Lang } from '../lib/types'
import { ErrorState,PageHeading } from '../components/ui'

import { guideVoice, recordingWav, translationRequest } from '../lib/translation'

export default function Translation() {
  const { t,lang } = useLanguage()
  const app = useApp()
  const action = useAction()
  const [source,setSource] = useState<Lang>('en')
  const [original,setOriginal] = useState('')
  const [translation,setTranslation] = useState('')
  const [listening,setListening] = useState<Lang>()
  const [playing,setPlaying] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const player = useRef<AudioContext | null>(null)
  const session = useRef(0)
  const target:Lang = source === 'en' ? 'ar' : 'en'
  const locked = !!listening || action.busy || playing

  useEffect(() => () => {
    session.current++
    const mic = recorder.current
    recorder.current = null
    mic?.stream.getTracks().forEach(track => track.stop())
    const audio = player.current
    player.current = null
    void audio?.close()
  },[])

  function translate(input:string | Blob,from:Lang) {
    setTranslation('')
    void action.run(async () => {
      const body = typeof input === 'string' ? {text:input} : await recordingWav(input)
      const response = await translationRequest('?from='+from,body,lang)
      return await response.json() as {original:string;translation:string}
    },result => {
      setSource(from)
      setOriginal(result.original)
      setTranslation(result.translation)
    })
  }

  async function speak(language:Lang) {
    if (listening) {
      session.current++
      if (recorder.current?.state === 'recording') recorder.current.stop()
      else setListening(undefined)
      return
    }
    action.setError('')
    setListening(language)
    const id = ++session.current
    let stream:MediaStream | undefined
    const timer = window.setTimeout(() => {
      if (session.current !== id) return
      session.current++
      setListening(undefined)
      action.setError(t('Allow microphone access and try again.','اسمح باستخدام الميكروفون وأعد المحاولة.'))
    },15000)
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true})
      if (session.current !== id) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      const mic = new MediaRecorder(stream)
      recorder.current = mic
      const chunks:Blob[] = []
      mic.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      mic.onstop = () => {
        clearTimeout(stopTimer)
        mic.stream.getTracks().forEach(track => track.stop())
        if (recorder.current !== mic) return
        recorder.current = null
        setListening(undefined)
        if (chunks.length) translate(new Blob(chunks,{type:mic.mimeType}),language)
        else action.setError(t('No audio recorded. Try again.','لم يُسجّل صوت. أعد المحاولة.'))
      }
      mic.start()
      const stopTimer = window.setTimeout(() => {
        if (mic.state === 'recording') mic.stop()
      },30000)
    } catch {
      stream?.getTracks().forEach(track => track.stop())
      if (session.current !== id) return
      setListening(undefined)
      action.setError(t('Check microphone access.','تحقّق من إذن الميكروفون.'))
    } finally { clearTimeout(timer) }
  }

  function stopPlayback() {
    void player.current?.close()
    player.current = null
    setPlaying(false)
  }

  async function play() {
    if (player.current) return stopPlayback()
    action.setError('')
    const audio = new AudioContext()
    player.current = audio
    setPlaying(true)
    try {
      await audio.resume()
      const response = await translationRequest('/speech',{text:translation,voice:guideVoice(),lang:target},lang)
      const pcm = new Int16Array(await response.arrayBuffer())
      if (player.current !== audio) return
      const buffer = audio.createBuffer(1,pcm.length,24000)
      buffer.copyToChannel(Float32Array.from(pcm,value => value/32768),0)
      const sound = audio.createBufferSource()
      sound.buffer = buffer
      sound.connect(audio.destination)
      sound.onended = () => { if (player.current === audio) stopPlayback() }
      sound.start()
    } catch (error) {
      if (player.current !== audio) return
      stopPlayback()
      action.setError(error instanceof Error ? error.message : t('Playback failed','تعذّر تشغيل الصوت'))
    }
  }

  function swap() {
    setSource(target)
    if (translation) {
      setOriginal(translation)
      setTranslation(original)
    }
    action.setError('')
  }
  return <div className="container page stack">
    <PageHeading title={['Live translation','الترجمة الفورية']} description={['Find the right words for directions, cafés, markets and everyday conversations.','اعثر على العبارات المناسبة للاتجاهات والمقاهي والأسواق والمحادثات اليومية.']}/>
    <div className="panel stack"><div className="row wrap"><label>{t('From','من')}<select disabled={locked} value={source} onChange={event => {
      const next = event.target.value as Lang
      if (next !== source) swap()
    }}><option value="en">English</option><option value="ar">العربية</option></select></label>
    <button className="icon-button" onClick={swap} disabled={locked} aria-label={t('Swap languages','بدّل اللغتين')}><ArrowLeftRight size={19}/></button>
    <label>{t('To','إلى')}<select disabled={locked} value={target} onChange={event => { if (event.target.value !== target) swap() }}><option value="en">English</option><option value="ar">العربية</option></select></label></div>
    <div className="form-grid"><div className="stack"><label>{t('Original text','النص الأصلي')}<textarea dir="auto" maxLength={4000} disabled={locked} value={original} onChange={event => { setOriginal(event.target.value); setTranslation('') }}/></label>
      <button className="button outline" disabled={locked && listening !== source} onClick={() => speak(source)}><Mic size={17}/>{listening === source ? t('Stop and translate','أوقف التسجيل وترجم') : t('Speak in source language','تحدث باللغة الأصلية')}</button></div>
      <div className="stack"><label>{t('Translation','الترجمة')}<textarea aria-label={t('Translation','الترجمة')} dir="auto" value={translation} readOnly aria-live="polite"/></label>
      <button className="button outline" disabled={locked && listening !== target} onClick={() => speak(target)}><Mic size={17}/>{listening === target ? t('Stop and translate','أوقف التسجيل وترجم') : t('Speak in target language','تحدث باللغة الأخرى')}</button></div></div>
    <div className="actions"><button className="button primary" disabled={!original.trim() || locked} onClick={() => translate(original,source)}>{action.busy ? t('Translating…','جارٍ الترجمة…') : t('Translate','ترجم')}</button>
      <button className="button outline" disabled={!translation || !!listening || action.busy} onClick={play}><Volume2 size={17}/>{playing ? t('Stop','إيقاف') : t('Play translation','شغّل الترجمة')}</button>
      <button className="button outline" disabled={!translation || locked} onClick={() => void action.run(() => navigator.clipboard.writeText(translation),() => app.notify(t('Translation copied','نُسخت الترجمة')))}><Copy size={17}/>{t('Copy','نسخ')}</button></div>
    {action.error && <ErrorState message={action.error}/>}</div>
    <h2>{t('Common phrases','عبارات شائعة')}</h2><div className="related-grid">{Object.entries(phraseGroups).map(([key,label]) => <section className="panel stack" key={key}><h3>{label[source === 'ar' ? 1:0]}</h3>
      {phrases.filter(phrase => phrase.group === key).map(phrase => <button disabled={locked} className="phrase" key={phrase.en} onClick={() => { action.setError(''); setOriginal(phrase[source]); setTranslation(phrase[target]) }}><span>{phrase.en}</span><span lang="ar" dir="rtl">{phrase.ar}</span></button>)}</section>)}</div>
  </div>
}
