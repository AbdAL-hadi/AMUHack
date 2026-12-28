import {apiBase, ApiError, requestJson} from './http'
import type {Lang, Point, SourceLink} from './types'

export type Phase = 'ready'|'connecting'|'listening'|'thinking'|'speaking'|'disconnected'|'error'|'muted'
export type Speaker = 'user'|'guide'
interface CallEvents {
  phase:(value:Phase)=>void
  fail:(code:string)=>void
  caption:(role:Speaker,text:string)=>void
  sources:(links:SourceLink[])=>void
  meter:(level:number,bands:number[])=>void
  reset:()=>void
}

export class GuideCall {
  private socket?:WebSocket
  private audio?:AudioContext
  private stream?:MediaStream
  private input?:AudioWorkletNode
  private players=new Set<AudioBufferSourceNode>()
  private next=0
  private noise=0.003
  private speechFrames=0
  private turnOpen=false
  private discardTurn=false
  private closed=false
  private ready=false
  private muted=false
  private frame=0
  private timeout=0
  private events:CallEvents
  constructor(events:CallEvents){this.events=events}

  // PCM arrives every 20 ms. Don't wait for a server round trip to silence playback.
  private detectSpeech(frame:ArrayBuffer){
    const samples=new Int16Array(frame)
    let energy=0,crossings=0
    for(let i=0;i<samples.length;i++){
      energy+=samples[i]*samples[i]
      if(i>0&&(samples[i]<0)!==(samples[i-1]<0))crossings++
    }
    const rms=Math.sqrt(energy/samples.length)/32768
    const threshold=Math.max(0.013,this.noise*3.2)
    if(!this.players.size||rms<threshold){
      // Track steady ambience slowly, without learning loud speech as silence.
      this.noise+=(Math.min(0.024,rms)-this.noise)*(rms<this.noise?0.12:0.018)
      this.speechFrames=0
      return
    }
    // A short click or high-frequency hiss alone should not cut off the guide.
    if(crossings<2||crossings>130){this.speechFrames=0;return}
    if(++this.speechFrames>=4)this.interrupt()
  }
  interrupt(){
    if(!this.players.size)return
    // The provider may already have finished sending a still-playing turn.
    this.discardTurn=this.turnOpen
    this.clearAudio()
    this.events.phase('listening')
  }
  private clearAudio(){
    this.speechFrames=0
    for(const player of this.players){
      player.onended=null
      player.stop()
      player.disconnect()
    }
    this.players.clear()
    this.next=0
  }
  close(){
    if(this.closed)return
    this.closed=true
    clearTimeout(this.timeout)
    cancelAnimationFrame(this.frame)
    this.clearAudio()
    this.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()})
    this.input?.port.close()
    this.input?.disconnect()
    if(this.socket?.readyState===WebSocket.OPEN)this.send({type:'end'})
    this.socket?.close()
    void this.audio?.close()
  }
  private fail(code:string){
    if(this.closed)return
    this.close()
    this.events.fail(code)
  }
  private send(value:object){
    if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify(value))
  }
  mute(value:boolean){
    this.speechFrames=0
    this.muted=value
    this.stream?.getAudioTracks().forEach(track=>{track.enabled=!value})
    if(value)this.send({type:'mute'})
  }
  text(text:string){
    if(!this.ready||this.closed)return
    this.interrupt()
    this.send({type:'text',text})
    this.events.phase('thinking')
  }
  private play(data:ArrayBuffer,output:AnalyserNode){
    const audio=this.audio!
    const pcm=new Int16Array(data)
    if(!pcm.length)return
    const buffer=audio.createBuffer(1,pcm.length,24000)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<pcm.length;i++)samples[i]=pcm[i]/32768
    const player=audio.createBufferSource()
    player.buffer=buffer
    player.connect(output)
    this.players.add(player)
    player.onended=()=>{
      player.disconnect()
      this.players.delete(player)
      if(!this.players.size&&!this.closed)this.events.phase('listening')
    }
    this.next=Math.max(this.next,audio.currentTime+0.015)
    player.start(this.next)
    this.next+=buffer.duration
    this.events.phase('speaking')
  }
  async start(lang:Lang,voice:string,context:object,point?:Point){
    try{
      if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)return this.fail('unsupported')
      const audio=this.audio=new AudioContext()
      await audio.resume()
      if(this.closed)return
      await audio.audioWorklet.addModule('/guide-input.js')
      if(this.closed)return
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
      this.stream=stream
      stream.getAudioTracks().forEach(t=>{t.onended=()=>this.fail('mic')})
      const {token}=await requestJson<{token:string}>('/voice/ticket','POST',{})
      if(this.closed)return
      const source=audio.createMediaStreamSource(stream)
      const input=this.input=new AudioWorkletNode(audio,'guide-input',{numberOfOutputs:0})
      const mic=audio.createAnalyser(),output=audio.createAnalyser()
      mic.fftSize=output.fftSize=256
      source.connect(mic)
      source.connect(input)
      output.connect(audio.destination)
      const bins=new Uint8Array(128)
      let last=0
      const animate=(now:number)=>{
        if(this.closed)return
        if(now-last>45){
          last=now
          const meter=this.players.size?output:mic
          meter.getByteFrequencyData(bins)
          const bands=Array.from({length:17},(_,i)=>bins[1+i*2]/255)
          this.events.meter(Math.max(...bands),bands)
        }
        this.frame=requestAnimationFrame(animate)
      }
      animate(0)
      const url=new URL(apiBase+'/voice/live',window.location.href)
      url.protocol=url.protocol==='https:'?'wss:':'ws:'
      const ws=this.socket=new WebSocket(url,['palestinepath-voice-v1','ticket.'+token])
      ws.binaryType='arraybuffer'
      this.timeout=window.setTimeout(()=>this.fail('timeout'),20000)
      ws.onopen=()=>this.send({token,lang,voice,context,share:Boolean(point),point})
      ws.onclose=ws.onerror=()=>this.fail('network')
      input.port.onmessage=({data})=>{
        if(this.closed||!this.ready||this.muted)return
        this.detectSpeech(data)
        if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<32000)ws.send(data)
      }
      ws.onmessage=({data})=>{
        if(this.closed)return
        if(data instanceof ArrayBuffer){
          if(!this.discardTurn){this.turnOpen=true;this.play(data,output)}
          return
        }
        const msg=JSON.parse(data)
        if(['interrupt','turn','recover'].includes(msg.type)){
          this.turnOpen=false
          this.discardTurn=false
        }
        switch(msg.type){
          case 'ready': clearTimeout(this.timeout);this.ready=true;this.events.phase('listening');break
          case 'recover': this.ready=false;this.clearAudio();this.events.phase('connecting');break
          case 'reset': this.events.reset();break
          case 'error': this.fail(msg.code);break
          case 'interrupt': this.clearAudio();this.events.phase('listening');break
          case 'turn': if(!this.players.size)this.events.phase('listening');break
          case 'caption':
            if(this.discardTurn&&msg.role==='guide')break
            if(msg.role==='user'&&!this.players.size)this.events.phase('thinking')
            this.events.caption(msg.role,msg.text);break
          case 'thinking':this.events.phase('thinking');break
          case 'sources':this.events.sources(msg.links);break
        }
      }
    }catch(error){
      this.fail(error instanceof ApiError?(error.status===429?'quota':error.status===503?'config':'network'):
        error instanceof DOMException&&['NotAllowedError','NotFoundError','NotReadableError'].includes(error.name)?'mic':'network')
    }
  }
}
