import { useEffect,useRef,useState,type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Maximize2, Mic, MicOff, Minimize2, Send, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { api,demo } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp } from '../lib/state'
import type { Change,Lang,Plan,Revision,VoiceContext } from '../lib/types'
import { DemoTag,ErrorState,Modal,PlanStats } from '../components/ui'
import { Replan } from './ActiveJourney'

type Message = { kind:'user'|'assistant'; text:string }
type Phase = 'disconnected'|'connecting'|'listening'|'thinking'|'speaking'
const labels = {
  disconnected:['Disconnected','غير متصل'], connecting:['Connecting…','جارٍ الاتصال…'], listening:['Listening','جارٍ الاستماع'],
  thinking:['Thinking','جارٍ التفكير'], speaking:['Speaking','جارٍ التحدث'],
} as const

export default function VoiceAssistant() {
  const { t,lang } = useLanguage()
  const app = useApp()
  const action = useAction()
  const [expanded,setExpanded] = useState(false)
  const [phase,setPhase] = useState<Phase>('disconnected')
  const [language,setLanguage] = useState<Lang>(lang)
  const [mute,setMute] = useState(false)
  const [speaker,setSpeaker] = useState(true)
  const [chat,setChat] = useState<Message[]>([])
  const [entry,setEntry] = useState('')
  const [change,setChange] = useState<Change>()
  const [proposal,setProposal] = useState<Plan>()
  const [showRevision,setShowRevision] = useState(false)
  const [voiceError,setVoiceError] = useState('')
  const [locationLabel,setLocationLabel] = useState('')
  const [transport] = useState(() => ({ session:'',socket:null as WebSocket | null, stream:null as MediaStream | null,
    recorder:null as MediaRecorder | null, players:new Set<HTMLAudioElement>(), generation:0 }))
  const transcript = useRef<HTMLDivElement>(null)
  const active = app.journeys.find(journey => journey.id === app.assistant?.journeyId && journey.status === 'active') ?? app.active
  const current = active?.plan.stops.find(place => place.id === active.currentId) ?? active?.plan.stops.find(place => !active.visited.includes(place.id) && !active.skipped.includes(place.id))
  const relatedPlace = app.places.find(place => place.id === app.assistant?.placeId)
  const context:VoiceContext = { location:app.location,journeyId:active?.id,stopId:current?.id,...app.assistant }
  const proposalRevision:Revision | undefined = active && proposal ? {
    plan:proposal, preferences:active.preferences,
    added:proposal.stops.filter(place => !active.plan.stops.some(stop => stop.id === place.id)),
    removed:active.plan.stops.filter(place => !active.visited.includes(place.id) && !active.skipped.includes(place.id) && !proposal.stops.some(stop => stop.id === place.id)),
  } : undefined
  function disconnect() {
    transport.generation++
    const session = transport.session
    transport.session = ''
    if (transport.recorder?.state !== 'inactive') transport.recorder?.stop()
    transport.socket?.close()
    transport.stream?.getTracks().forEach(track => track.stop())
    transport.players.forEach(player => { player.pause(); player.removeAttribute('src') })
    transport.players.clear()
    transport.stream = null
    transport.socket = null
    transport.recorder = null
    if (session) void api.voice.disconnect(session).catch(() => undefined)
  }
  useEffect(() => disconnect,[transport])
  useEffect(() => { if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight },[chat])
  useEffect(() => { transport.stream?.getAudioTracks().forEach(track => { track.enabled = !mute }) },[mute,transport])
  useEffect(() => { transport.players.forEach(player => { player.muted = !speaker }) },[speaker,transport])
  const speakerState = useRef(speaker)
  speakerState.current = speaker
  async function connect() {
    const generation = ++transport.generation
    setPhase('connecting'); setVoiceError('')
    if (demo) {
      try { await api.voice.connect(context,language) } catch {
        if (generation === transport.generation) { setPhase('disconnected'); setVoiceError(t('Live voice is unavailable in demo mode. Try text chat below.','الصوت المباشر غير متاح في الوضع التجريبي. جرّب المحادثة النصية أدناه.')) }
      }
      return
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone recording is unavailable.')
      const stream = await navigator.mediaDevices.getUserMedia({ audio:true })
      if (generation !== transport.generation) { stream.getTracks().forEach(track => track.stop()); return }
      transport.stream = stream
      stream.getAudioTracks().forEach(track => { track.enabled = !mute })
      const session = await api.voice.connect(context,language)
      if (generation !== transport.generation) { void api.voice.disconnect(session.id).catch(() => undefined); return }
      transport.session = session.id
      const url = new URL(session.signalingUrl,location.href)
      if (url.protocol !== 'wss:' && !(url.protocol === 'ws:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw new Error('The voice connection was rejected.')
      const socket = new WebSocket(url)
      const recorder = new MediaRecorder(stream)
      transport.socket = socket
      transport.recorder = recorder
      socket.onopen = () => {
        if (generation !== transport.generation) return
        socket.send(JSON.stringify({ type:'start',mimeType:recorder.mimeType,language }))
        recorder.start(300); setPhase('listening')
      }
      recorder.ondataavailable = event => { if (socket.readyState === WebSocket.OPEN && event.data.size) socket.send(event.data) }
      socket.onmessage = event => {
        if (generation !== transport.generation || typeof event.data !== 'string') return
        try {
          const update = JSON.parse(event.data)
          if (update.phase in labels) setPhase(update.phase as Phase)
          if (typeof update.text === 'string') setChat(messages => [...messages,{ kind:update.role === 'user' ? 'user':'assistant',text:update.text }])
          if (update.change) setChange(update.change as Change)
          if (update.plan) setProposal(update.plan as Plan)
          if (typeof update.audio === 'string' && /^data:audio\/[\w.+-]+;base64,/.test(update.audio)) {
            const audio = new Audio(update.audio); audio.muted = !speakerState.current; transport.players.add(audio)
            audio.addEventListener('ended',() => transport.players.delete(audio),{ once:true })
            void audio.play().catch(() => transport.players.delete(audio))
          }
        } catch { setVoiceError(t('A voice message could not be read.','تعذّر قراءة رسالة صوتية.')) }
      }
      socket.onclose = () => { if (generation === transport.generation) { disconnect(); setPhase('disconnected') } }
      socket.onerror = () => { if (generation === transport.generation) { disconnect(); setPhase('disconnected'); setVoiceError(t('Voice connection failed.','فشل الاتصال الصوتي.')) } }
    } catch {
      if (generation === transport.generation) { disconnect(); setPhase('disconnected'); setVoiceError(t('Voice is unavailable. Check microphone permissions and the service connection.','الصوت غير متاح. تحقّق من إذن الميكروفون واتصال الخدمة.')) }
    }
  }
  function send(message:string) {
    if (!message.trim() || action.busy) return
    setChat(messages => [...messages,{ kind:'user',text:message }]); setEntry('')
    void action.run(() => api.ai.answer(message,context,relatedPlace ?? current),reply => {
      setChat(messages => [...messages,{ kind:'assistant',text:reply.message[language === 'ar' ? 1:0] }])
      setChange(reply.change); setProposal(reply.plan)
    })
  }
  if (showRevision && active) return <Replan journey={active} initial={change} initialRevision={proposalRevision} onClose={() => { setShowRevision(false); setChange(undefined); setProposal(undefined) }}/>

  return <Modal title={t('AI Travel Assistant','مساعد السفر الذكي')} onClose={() => app.setAssistant(null)} expanded={expanded}>
    <div className="stack assistant-panel">
      <div className="row wrap"><div className="actions">{demo && <DemoTag/>}<span role="status">{labels[phase][lang === 'ar' ? 1:0]}</span></div>
      <div className="actions"><select aria-label={t('Conversation language','لغة المحادثة')} value={language} disabled={phase !== 'disconnected'} onChange={event => setLanguage(event.target.value as Lang)}><option value="en">English</option><option value="ar">العربية</option></select>
        <button className="icon-button" aria-label={expanded ? t('Compact view','عرض مصغّر') : t('Expand assistant','وسّع المساعد')} aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}</button></div></div>
      <div className="voice-stage"><div className={'wave ' + (phase === 'disconnected' ? 'idle':'')} aria-hidden="true">{[14,27,38,54,35,23,12].map((height,index) => <i key={index} style={{height:height + 'px',animationDelay:index*85 + 'ms'}}/>)}</div>
        <div className="actions">
          <button className="icon-button" aria-label={mute ? t('Unmute microphone','تشغيل الميكروفون') : t('Mute microphone','كتم الميكروفون')} aria-pressed={mute} onClick={() => setMute(!mute)}>{mute ? <MicOff size={18}/> : <Mic size={18}/>}</button>
          <button className="button primary" onClick={() => phase === 'disconnected' ? void connect() : (disconnect(),setPhase('disconnected'))}>{phase === 'disconnected' ? t('Start voice','ابدأ المحادثة الصوتية') : t('End voice','أنه المحادثة الصوتية')}</button>
          <button className="icon-button" aria-label={t('Toggle speaker','تبديل مكبّر الصوت')} aria-pressed={speaker} onClick={() => setSpeaker(!speaker)}>{speaker ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button>
        </div>
      </div>
      {voiceError && <ErrorState message={voiceError}/>}
      <div className="notice"><Sparkles size={18}/><span>{relatedPlace ? t(relatedPlace.name) : current ? t(current.name) : t('Jerusalem travel help','مساعدة السفر في القدس')}
        {active && ' · ' + t(active.title)}{app.location && ' · ' + t('GPS available','الموقع متاح')}{locationLabel}</span>
        {app.location && !locationLabel && <button className="text-link" onClick={() => setLocationLabel(' · ' + app.location?.map(value => value.toFixed(3)).join(', '))}>{t('Show coordinates','عرض الإحداثيات')}</button>}</div>
      <div className="transcript" role="log" aria-live="polite" ref={transcript}>
        {!chat.length && <p>{t('Ask a question about a landmark or change an active route.','اطرح سؤالاً عن معلم أو عدّل مساراً جارياً.')}</p>}
        {chat.map((message,index) => <div className={'bubble ' + message.kind} key={index}>{message.text}</div>)}
        {action.busy && <div className="bubble assistant">{t('Thinking…','جارٍ التفكير…')}</div>}
      </div>
      {action.error && <ErrorState message={action.error}/>}
      {proposal && <PlanStats plan={proposal}/>}
      {(change || proposal) && active && <button className="button outline" onClick={() => setShowRevision(true)}>{t('Review route change','راجع تعديل المسار')}</button>}
      {proposal && !active && <button className="button outline" onClick={() => void action.run(async () => {
        const { defaults } = await import('../lib/planner')
        return app.saveJourney({ id:crypto.randomUUID(),title:['Assistant itinerary','مسار المساعد'],plan:proposal,preferences:{ ...defaults(),language },status:'planned',visited:[],skipped:[] })
      },() => { setProposal(undefined); app.notify(t('Journey saved','حُفظت الرحلة')) })}>{t('Confirm and save plan','أكّد الخطة واحفظها')}</button>}
      <div className="chips">
        <button className="chip" onClick={() => send(t('Shorten my itinerary','اختصر رحلتي'))}>{t('Shorten my itinerary','اختصر رحلتي')}</button>
        <button className="chip" onClick={() => send(t('Tell me about this landmark','أخبرني عن هذا المعلم'))}>{t('About this landmark','عن هذا المعلم')}</button>
        <button className="chip" onClick={() => send(t('Where should I go next?','إلى أين أذهب بعد ذلك؟'))}>{t('Next stop','المحطة التالية')}</button>
        {([['/trips/new','Plan my visit','خطّط لزيارتي'],['/explore?category=food','Find nearby food','ابحث عن طعام قريب'],['/translate','Translate','ترجمة'],['/fair-price','Understand a price','تعرّف إلى السعر']] as const).map(([to,en,ar]) =>
          <Link className="chip" key={to} to={to} onClick={() => app.setAssistant(null)}>{t(en,ar)}<ArrowUpRight size={14}/></Link>)}
      </div>
      <form className="chat-entry" onSubmit={(event:FormEvent) => { event.preventDefault(); send(entry) }}>
        <input aria-label={t('Message','الرسالة')} placeholder={t('Type a message…','اكتب رسالة…')} value={entry} onChange={event => setEntry(event.target.value)}/>
        <button className="icon-button primary" aria-label={t('Send message','أرسل الرسالة')} disabled={!entry.trim() || action.busy}><Send size={18}/></button>
      </form>
    </div>
  </Modal>
}
