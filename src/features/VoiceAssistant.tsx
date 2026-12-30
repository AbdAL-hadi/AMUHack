import { guideVoice, saveGuideVoice } from '../lib/translation'
import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {AudioLines,Captions,MapPin,Mic,MicOff,Phone,PhoneOff,Send} from 'lucide-react'
import {Modal,SourceLinks} from '../components/ui'
import {useLanguage} from '../lib/i18n'
import {useApp} from '../lib/state'
import {api} from '../lib/api'
import {GuideCall,type Phase,type Speaker} from '../lib/guideCall'
import type {Lang,Local,Point,SourceLink} from '../lib/types'
import './guide.css'

const labels:Record<Phase,Local>={
  ready:['Ready to call','جاهز للمكالمة'],connecting:['Connecting…','جارٍ الاتصال…'],
  listening:['Listening','المرشد بستمع إلك'],speaking:['Speaking','المرشد بحكي'],
  thinking:['Thinking…','جارٍ التفكير…'],muted:['Microphone muted','الميكروفون مكتوم'],
  disconnected:['Call ended','انتهت المكالمة'],error:['Call unavailable','تعذّر الاتصال'],
}
const errors:Record<string,Local>={
  mic:['Allow microphone access, then try again.','اسمح باستخدام الميكروفون وحاول مرة ثانية.'],
  unsupported:['This browser needs microphone and Web Audio support.','يتطلب الاتصال متصفحًا يدعم الميكروفون ومعالجة الصوت.'],
  quota:['Call limit reached or quota exhausted. Try later.','وصلنا لحدّ المكالمات أو الحصة المتاحة. جرّب لاحقًا.'],
  config:['Voice service is not configured.','خدمة الصوت غير مهيأة.'],
  limit:['Call limit reached.','انتهى الحد المسموح للمكالمة.'],
  network:['Connection lost. Start a new call to retry.','انقطع الاتصال. ابدأ مكالمة جديدة للمحاولة.'],
}
// Keep the city name spelled conventionally even across streamed caption fragments.
function written(text:string){
  return text.replace(/([بوف]?)[َُِ]?الْ?[أإ]ُ?دْ?س/g,'$1القدس')
}

interface Line {role:Speaker;text:string}

export default function VoiceAssistant(){
  const app=useApp()
  const {lang,t}=useLanguage()
  const [language,setLanguage]=useState<Lang>(lang)
  const [voice,setVoice]=useState<string>(guideVoice)
  const [phase,setPhase]=useState<Phase>('ready')
  const [error,setError]=useState('')
  const [muted,setMuted]=useState(false)
  const [seconds,setSeconds]=useState(0)
  const [point,setPoint]=useState<Point>()
  const [gps,setGps]=useState<'idle'|'waiting'|'denied'>('idle')
  const [lines,setLines]=useState<Line[]>([])
  const [captions,setCaptions]=useState(true)
  const [links,setLinks]=useState<SourceLink[]>([])
  const [entry,setEntry]=useState('')
  const call=useRef<GuideCall|null>(null)
  const stage=useRef<HTMLDivElement>(null)
  const started=useRef(0)
  const busy=!['ready','disconnected','error'].includes(phase)
  const connected=busy&&phase!=='connecting'
  const journey=app.journeys.find(j=>j.id===app.assistant?.journeyId&&j.status==='active')??app.active
  const remaining=journey?.plan.stops.filter(s=>!journey.visited.includes(s.id)&&!journey.skipped.includes(s.id))??[]
  const current=journey?.plan.stops.find(s=>s.id===(app.assistant?.stopId??journey.currentId))??remaining[0]
  const place=app.places.find(p=>p.id===app.assistant?.placeId)

  function finish(){
    call.current?.close()
    call.current=null
    setPhase('disconnected')
    setMuted(false)
    setPoint(undefined)
    setEntry('')
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden&&call.current)finish()}
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('pagehide',finish)
    return ()=>{
      document.removeEventListener('visibilitychange',hide)
      window.removeEventListener('pagehide',finish)
      call.current?.close()
    }
  },[])
  useEffect(()=>{
    if(!busy)return
    const timer=setInterval(()=>{
      if(started.current)setSeconds(Math.floor((Date.now()-started.current)/1000))
    },500)
    return ()=>clearInterval(timer)
  },[busy])

  function location(){
    if(point){setPoint(undefined);return}
    if(!navigator.geolocation){setGps('denied');return}
    setGps('waiting')
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setPoint([coords.latitude,coords.longitude].map(x=>Math.round(x*1000)/1000) as Point)
      setGps('idle')
    },()=>setGps('denied'),{timeout:8000,enableHighAccuracy:false})
  }
  function append(role:Speaker,text:string){
    setLines(old=>{
      const last=old.at(-1)
      return last?.role===role?[...old.slice(0,-1),{role,text:last.text+text}]:[...old,{role,text}]
    })
  }
  function start(){
    if(call.current||document.hidden)return
    started.current=0
    setPhase('connecting');setSeconds(0);setError('');setLines([]);setLinks([]);setMuted(false)
    const live=new GuideCall({
      phase:value=>{
        if(value==='listening'&&!started.current)started.current=Date.now()
        setPhase(value)
      },
      fail:code=>{finish();setPhase('error');setError(code)},
      caption:append,
      reset:()=>app.notify(t('Reconnected with a new session','عدنا للاتصال بجلسة جديدة')),
      sources:items=>setLinks(old=>Array.from(new Map([...items,...old].map(x=>[x.url,x])).values()).slice(0,6)),
      meter:(level,bands)=>{
        const el=stage.current
        if(!el)return
        el.style.setProperty('--energy',String(level))
        el.querySelectorAll<HTMLElement>('.guide-wave i').forEach((bar,i)=>{
          bar.style.height=(4+bands[Math.abs(i-16)]*32)+'px'
        })
      },
    })
    call.current=live
    void live.start(language,voice,{
      selected:place?.slug??app.assistant?.placeId,
      journey:journey&&{current:current?.slug??current?.id,remaining:remaining.filter(s=>s.id!==current?.id).map(s=>s.slug??s.id),
        budget:journey.preferences.budget,interests:journey.preferences.interests},
    },point)
  }
  const status=muted&&phase==='listening'?'muted':phase
  const time=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  const last=lines.at(-1)
  return <Modal title={t('Palestine Guide','مرشد فلسطين')} expanded onClose={()=>{finish();app.setAssistant(null)}}>
    <div className="guide-call">
      <div className="guide-stage" ref={stage} data-active={connected}>
        <div className="guide-clock"><span/> {busy||seconds?time:t('AI tour guide','مرشد سياحي ذكي')}</div>
        <button type="button" className="guide-orb" disabled={phase!=='speaking'} aria-label={t('Interrupt guide','قاطع المرشد')}
          onClick={()=>call.current?.interrupt()}><AudioLines size={49} strokeWidth={1.4}/></button>
        <div className="guide-wave" aria-hidden="true">{Array.from({length:33},(_,i)=><i key={i}/>)}</div>
        <strong role="status">{t(labels[status])}</strong>
        <small>{phase==='speaking'?t('Speak or tap the orb to interrupt','احكي أو اضغط عالدائرة عشان تقاطعني'):place?t(place.name):current?t(current.name):t('Explore Palestine','استكشف فلسطين')}</small>
        {busy&&captions&&last&&<p dir="auto" className="guide-caption">{written(last.text).slice(-160)}</p>}
      </div>
      {error&&<div className="notice error" role="alert">{t(errors[error]??errors.network)}</div>}
      {!busy&&<>
        <div className="guide-settings">
          <label>{t('Language','اللغة')}<select value={language} onChange={e=>setLanguage(e.target.value as Lang)}>
            <option value="ar">العربية</option><option value="en">English</option>
          </select></label>
          <label>{t('Voice','الصوت')}<select value={voice} onChange={e=>{saveGuideVoice(e.target.value); setVoice(e.target.value)}}>
            <option value="Kore">{t('Kore · Clear','Kore · واضح')}</option>
            <option value="Puck">{t('Puck · Lively','Puck · حيوي')}</option>
          </select></label>
        </div>
        <button className="guide-gps" disabled={gps==='waiting'} aria-pressed={!!point} onClick={location}><MapPin size={16}/>{point?t('Approximate location on · Remove','الموقع التقريبي مفعّل · إلغاء'):gps==='waiting'?t('Locating…','جارٍ تحديد الموقع…'):t('Share approximate location for this call','شارك موقعك التقريبي لهذه المكالمة')}</button>
        {gps==='denied'&&<small>{t('No location shared. You can still call.','لم تتم مشاركة الموقع. يمكنك الاتصال بدونه.')}</small>}
        <p className="guide-privacy">{t('Starting sends your voice, messages and relevant trip details to Google Gemini. Google may use free-tier data to improve products. Avoid private details. Location stays on our server for nearby search. Calls last up to 5 minutes.','عند الاتصال تُرسل صوتك ورسائلك وتفاصيل الرحلة ذات الصلة إلى Google Gemini. قد تستخدم Google بيانات الخطة المجانية لتحسين منتجاتها. تجنّب التفاصيل الخاصة. يُستخدم الموقع على خادمنا فقط للبحث القريب. حدّ المكالمة ٥ دقائق.')}</p>
      </>}
      <div className="guide-controls">
        {busy&&<button className="icon-button" aria-pressed={muted} disabled={!connected} aria-label={muted?t('Unmute','تشغيل الميكروفون'):t('Mute','كتم الميكروفون')} onClick={()=>{call.current?.mute(!muted);setMuted(!muted)}}>{muted?<MicOff/>:<Mic/>}</button>}
        <button className={'button '+(busy?'guide-end':'primary')} disabled={gps==='waiting'} onClick={busy?finish:start}>
          {busy?<PhoneOff size={19}/>:<Phone size={19}/>}{busy?t('End call','إنهاء المكالمة'):t('Start call','ابدأ المكالمة')}
        </button>
        {busy&&<button className="icon-button" aria-pressed={captions} aria-label={t('Live captions','النص المباشر')} onClick={()=>setCaptions(!captions)}><Captions/></button>}
      </div>
      {!!lines.length&&<details><summary>{t('Conversation','نص المحادثة')}</summary>
        <div className="transcript">{lines.map((line,i)=><div key={i} dir="auto" className={'bubble '+(line.role==='user'?'user':'assistant')}>{written(line.text)}</div>)}</div>
      </details>}
      <SourceLinks sources={links}/>
      {!busy&&<div className="chips">{([['/trips/new','Plan my visit','خطّط لزيارتي'],['/explore?category=food','Find food','مطاعم'],['/translate','Translate','ترجمة'],['/fair-price','Check prices','الأسعار']] as const).map(([to,en,ar])=><Link key={to} className="chip" to={to} onClick={()=>app.setAssistant(null)}>{t(en,ar)}</Link>)}</div>}
      <form className="chat-entry" onSubmit={async e=>{
        e.preventDefault()
        const text=entry.trim()
        if(!text)return
        setEntry('');append('user',text)
        if(connected)call.current?.text(text)
        else {
          const reply=await api.ai.answer(text,{placeId:place?.id,journeyId:journey?.id},place)
          if(!call.current)append('guide',t(reply.message))
        }
      }}>
        <input maxLength={400} disabled={phase==='connecting'} aria-label={t('Message','الرسالة')} value={entry} onChange={e=>setEntry(e.target.value)} placeholder={connected?t('Message the guide…','اكتب للمرشد…'):t('Local demo chat…','دردشة تجريبية محلية…')}/>
        <button className="icon-button primary" disabled={!entry.trim()||phase==='connecting'} aria-label={t('Send','إرسال')}><Send size={18}/></button>
      </form>
    </div>
  </Modal>
}
