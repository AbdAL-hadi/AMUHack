import {randomUUID} from 'node:crypto'
import {isIP} from 'node:net'
import {WebSocketServer,WebSocket} from 'ws'
import {hashSessionToken,readAuthCookie} from './authService.js'
import {connectLive,liveConfig,voices} from './liveGuide.js'
import {createKnowledge,safeContext} from './voiceKnowledge.js'

const owner=req=>hashSessionToken(readAuthCookie(req.headers.cookie)||'guest')
const nonce=req=>req.headers.cookie?.match(/(?:^|;\s*)quds_voice=([a-f0-9-]+)/)?.[1]
const quota=e=>/quota|resource.exhausted|429|rate.limit/i.test(String(e?.reason||e?.message||''))
const voiceProtocol='palestinepath-voice-v1'
const ticketPrefix='ticket.'

export function createVoiceRelay({config,repository,Event,connect=connectLive,maxMs=300000}){
  const lookup=createKnowledge(repository,Event)
  const configuredOrigins=config.clientOrigins?.filter(Boolean) || [config.clientOrigin?.replace(/\/$/,'')].filter(Boolean)
  const origins=new Set(configuredOrigins.length||config.onRender ? configuredOrigins :
    ['http://localhost:5174','http://127.0.0.1:5174','http://localhost:5173','http://127.0.0.1:5173'])
  function clientAddress(req){
    const peer=req.socket.remoteAddress
    if(!config.onRender)return {ip:peer,edge:false}
    // Render's public ingress provides the visitor IP separately from its proxy chain.
    for(const name of ['cf-connecting-ip','true-client-ip']){
      const header=req.headers[name]
      if(typeof header==='string'&&isIP(header.trim()))return {ip:header.trim().toLowerCase(),edge:true}
    }
    const header=req.headers['x-forwarded-for']
    const forwarded=typeof header==='string' ? header.split(',').at(-1).trim() : ''
    return {ip:isIP(forwarded)?forwarded.toLowerCase():peer,edge:false}
  }
  const tickets=new Map(),rates=new Map(),active=new Set()
  const diagnostics=new Map()
  function diagnose(stage,reason){
    if(!config.onRender)return
    const key=stage+':'+reason,now=Date.now()
    if((diagnostics.get(key)||0)>now)return
    diagnostics.set(key,now+15000)
    console.info('[voice] '+stage+' '+reason)
  }
  const wss=new WebSocketServer({
    noServer:true,maxPayload:8192,perMessageDeflate:false,
    handleProtocols:protocols=>protocols.has(voiceProtocol)?voiceProtocol:false,
  })
  function ticket(req,res){
    function reject(reason,status){
      diagnose('ticket-rejected',reason)
      return res.sendStatus(status)
    }
    if(!origins.has(req.headers.origin))return reject('origin',403)
    if(readAuthCookie(req.headers.cookie)&&!req.auth?.userId)return reject('session',401)
    if(!config.geminiApiKey)return reject('provider-unconfigured',503)
    const now=Date.now(),address=clientAddress(req)
    for(const [k,r] of rates) if(r.until<now) rates.delete(k)
    for(const [k,r] of tickets) if(r.until<now) tickets.delete(k)
    const rate=rates.get(address.ip)||{until:now+60000,n:0}
    rates.set(address.ip,rate)
    if(++rate.n>5)return reject('rate-limit',429)
    if(tickets.size>=64||active.size>=2)return reject('capacity',429)
    const token=randomUUID(),id=randomUUID()
    tickets.set(id,{address,token,origin:req.headers.origin,owner:owner(req),until:now+20000})
    res.cookie('quds_voice',id,{httpOnly:true,sameSite:'strict',secure:config.secureCookies,path:'/api/voice',maxAge:20000})
    res.set('Cache-Control','no-store').json({token})
  }
  function attach(server){
    server.on('upgrade',(req,socket,head)=>{
      function reject(reason){
        diagnose('upgrade-rejected',reason)
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      }
      if(req.url!=='/api/voice/live')return reject('path')
      if(!origins.has(req.headers.origin))return reject('origin')
      const id=nonce(req),t=tickets.get(id)
      if(!id)return reject('cookie-missing')
      if(!t)return reject('ticket-unknown-or-used')
      if(t.until<=Date.now()){
        tickets.delete(id)
        return reject('ticket-expired')
      }
      if(t.origin!==req.headers.origin)return reject('origin-mismatch')
      if(t.owner!==owner(req))return reject('session-mismatch')
      if(active.size>=2)return reject('capacity')

      const protocols=req.headers['sec-websocket-protocol']
      const offered=typeof protocols==='string' ? protocols.split(',').map(value=>value.trim()) : []
      const provesTicket=offered.includes(voiceProtocol)&&offered.includes(ticketPrefix+t.token)
      if(offered.length&&!provesTicket)return reject('ticket-proof')
      const address=clientAddress(req)
      const ipMismatch=t.address.ip!==address.ip
      // Direct clients and two verified edge addresses must still match. If Render
      // only supplies proxy addresses, require both the cookie and upgrade proof.
      if(ipMismatch&&(!config.onRender||(t.address.edge&&address.edge)||!provesTicket))return reject('client-address')

      tickets.delete(id)
      wss.handleUpgrade(req,socket,head,ws=>{
        if(ipMismatch)diagnose('upgrade-accepted','proxy-address-changed')
        begin(ws,t)
      })
    })
  }
  function begin(ws,t){
    const user=t.owner===hashSessionToken('guest')?t.address.ip:t.owner
    if(active.has(user)||active.size>=2) return ws.close(1008,'busy')
    active.add(user)
    let session,started=false,ended=false,retried=false,handle,attempt=0,alive=true
    let params,ctx,reset=0,frames=0,bytes=0,calls=0
    const cancelled=new Set()
    const send=data=>{if(!ended&&ws.readyState===WebSocket.OPEN) ws.send(Buffer.isBuffer(data)?data:JSON.stringify(data))}
    let timeout=setTimeout(()=>stop('timeout'),10000)
    const deadline=setTimeout(()=>stop('limit'),maxMs)
    const pulse=setInterval(()=>{
      if(!alive) return stop('network')
      alive=false
      ws.ping()
    },10000)
    ws.on('pong',()=>{alive=true})
    function stop(code){
      if(ended)return
      if(code) send({type:'error',code})
      ended=true
      clearTimeout(deadline);clearTimeout(timeout);clearInterval(pulse)
      active.delete(user)
      session?.close()
      if(ws.readyState===WebSocket.OPEN)ws.close(1000)
    }
    async function receive(m,seq){
      if(ended||seq!==attempt)return
      if(m.sessionResumptionUpdate?.resumable) handle=m.sessionResumptionUpdate.newHandle
      const c=m.serverContent
      if(c?.interrupted)send({type:'interrupt'})
      if(c?.inputTranscription?.text)send({type:'caption',role:'user',text:c.inputTranscription.text})
      if(c?.outputTranscription?.text)send({type:'caption',role:'guide',text:c.outputTranscription.text})
      for(const p of c?.modelTurn?.parts||[]){
        if(ws.bufferedAmount>1000000)return stop('network')
        if(p.inlineData?.mimeType?.startsWith('audio/pcm'))send(Buffer.from(p.inlineData.data,'base64'))
      }
      if(c?.turnComplete)send({type:'turn'})
      for(const id of m.toolCallCancellation?.ids||[])cancelled.add(id)
      if(!m.toolCall?.functionCalls)return
      send({type:'thinking'})
      const responses=[]
      for(const {name,id,args} of m.toolCall.functionCalls){
        if(++calls>60)return stop('limit')
        let response
        try{response=await lookup(name,args||{},ctx)}catch{response={error:'Information unavailable'}}
        if(ended||seq!==attempt||cancelled.has(id))continue
        const links=(response.results||[]).flatMap(x=>x.sources||[]).filter(x=>/^https?:\/\//.test(x.url)).slice(0,5)
        if(links.length)send({type:'sources',links})
        responses.push({id,name,response})
      }
      if(responses.length&&!ended&&seq===attempt)session?.sendToolResponse({functionResponses:responses})
    }
    async function open(){
      const seq=++attempt
      clearTimeout(timeout)
      timeout=setTimeout(()=>stop('timeout'),16000)
      const recover=e=>{
        if(ended||seq!==attempt)return
        if(quota(e))return stop('quota')
        if(!session||retried||e?.code===1008)return stop('network')
        retried=true
        const old=session
        session=null
        send({type:'recover'})
        void open()
        old.close()
      }
      try{
        const live=await connect(config.geminiApiKey,liveConfig(params.voice,params.lang,ctx.info,handle),{
          onmessage:m=>void receive(m,seq).catch(()=>stop('network')),onclose:recover,onerror:recover,
        })
        if(ended||attempt!==seq){live.close();return}
        session=live
        clearTimeout(timeout)
        send({type:'ready'})
        if(!retried)session.sendClientContent({turns:[{role:'user',parts:[{text:'Welcome me now.'}]}],turnComplete:true})
        else if(!handle)send({type:'reset'})
      }catch(e){recover(e)}
    }
    ws.on('message',async (data,binary)=>{
      if(ended)return
      if(Date.now()>reset){reset=Date.now()+1000;frames=bytes=0}
      if(++frames>100||(bytes+=data.length)>65000)return stop('limit')
      try{
        if(binary){
          if(!started||data.length%2)return stop('invalid')
          session?.sendRealtimeInput({audio:{data:data.toString('base64'),mimeType:'audio/pcm;rate=16000'}})
          return
        }
        const msg=JSON.parse(data.toString())
        if(started){
          if(msg.type==='mute')session?.sendRealtimeInput({audioStreamEnd:true})
          else if(msg.type==='end')stop()
          else if(msg.type==='text'&&typeof msg.text==='string'&&msg.text.trim()&&msg.text.length<=400)
            session?.sendRealtimeInput({text:msg.text
              .replace(/\S+@\S+\.\S+/g,'[private]')
              .replace(/(?:password|cookie|كلمة المرور|كلمة السر)\s*[:=]?\s*\S+/gi,'[private]')})
          else stop('invalid')
          return
        }
        if(msg.token!==t.token||!voices.includes(msg.voice)||!['ar','en'].includes(msg.lang))return stop('invalid')
        started=true
        params={voice:msg.voice,lang:msg.lang}
        const places=(await repository.listPublished()).data
        if(ended)return
        ctx={places,info:safeContext(msg.context,places)}
        if(msg.share===true&&Array.isArray(msg.point)&&msg.point.length===2&&msg.point.every((x,i)=>Number.isFinite(x)&&Math.abs(x)<=(i?180:90)))
          ctx.point=msg.point.map(x=>Math.round(x*1000)/1000)
        await open()
      }catch{stop('invalid')}
    })
    ws.on('close',()=>stop())
    ws.on('error',()=>stop())
  }
  return {ticket,attach,close:()=>{for(const ws of wss.clients)ws.terminate()}}
}
