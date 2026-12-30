import { apiBase } from './http'
import type { Lang } from './types'

export function guideVoice() {
  return localStorage.getItem('palestinepath.guideVoice') === 'Puck' ? 'Puck' : 'Kore'
}

export function saveGuideVoice(voice:string) {
  localStorage.setItem('palestinepath.guideVoice',voice)
}

export async function translationRequest(path:string, data:Blob | object, ui:Lang) {
  const audio = data instanceof Blob
  const message = (en:string,ar:string) => new Error(ui === 'ar' ? ar : en)
  let response:Response
  try {
    response = await fetch(apiBase+'/translation'+path,{
      method:'POST', signal:AbortSignal.timeout(45000),
      headers:{'Content-Type':audio ? 'audio/wav' : 'application/json'},
      body:audio ? data : JSON.stringify(data),
    })
  } catch { throw message('Check your connection and retry.','تحقّق من الاتصال وأعد المحاولة.') }
  if (response.status === 429) throw message('Usage limit reached. Try later.','بلغت حد الاستخدام. جرّب لاحقًا.')
  if (response.status === 422) throw message('Try a clearer or shorter phrase.','جرّب عبارة أوضح أو أقصر.')
  if (!response.ok) throw message('Translation service unavailable. Try again.','تعذّر الاتصال بخدمة الترجمة. أعد المحاولة.')
  return response
}

// Normalize browser recordings to mono PCM so WebM, MP4 and Ogg use the same API.
export async function recordingWav(blob:Blob) {
  const rate = 16000
  const decoder = new OfflineAudioContext(1,1,rate)
  const decoded = await decoder.decodeAudioData(await blob.arrayBuffer())
  const buffer = new ArrayBuffer(44+decoded.length*2)
  const view = new DataView(buffer)
  function tag(offset:number,value:string) {
    new Uint8Array(buffer,offset,value.length).set(new TextEncoder().encode(value))
  }
  tag(0,'RIFF')
  view.setUint32(4,buffer.byteLength-8,true)
  tag(8,'WAVEfmt ')
  view.setUint32(16,16,true)
  view.setUint16(20,1,true)
  view.setUint16(22,1,true)
  view.setUint32(24,rate,true)
  view.setUint32(28,rate*2,true)
  view.setUint16(32,2,true)
  view.setUint16(34,16,true)
  tag(36,'data')
  view.setUint32(40,decoded.length*2,true)
  decoded.getChannelData(0).forEach((sample,index) => {
    view.setInt16(44+index*2,Math.max(-1,Math.min(1,sample))*32767,true)
  })
  return new Blob([buffer],{type:'audio/wav'})
}
