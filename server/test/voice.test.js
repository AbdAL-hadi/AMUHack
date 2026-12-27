import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import express from 'express'
import WebSocket from 'ws'
import {createKnowledge,safeContext,tools} from '../src/services/voiceKnowledge.js'
import {createVoiceRelay} from '../src/services/voiceRelay.js'
import {liveConfig} from '../src/services/liveGuide.js'

const place={name:{en:'A cafe'},slug:'local-cafe',location:{coordinates:[35.23,31.78]},dataMode:'verified',placeType:'restaurant',datasetVersion:'hospitality-v1'}
const repository={listPublished:async()=>({data:[place]}),findPublishedByIdentifier:async()=>null}
const lookup=createKnowledge(repository)
const ctx={places:[place,{...place,dataMode:'demo'}]}

test('bilingual landmark retrieval, preserved hierarchy and restricted navigation',async()=>{
  for(const [query,id] of [['احكيلي عن باب العامود.','damascus-gate'],['Tell me about the Church of the Holy Sepulchre.','holy-sepulchre'],['احكيلي عن تاريخ القدس.','jerusalem-old-city'],['سوق القطانين','qattanin-market'],['جبل الزيتون','mount-of-olives']]){
    const {results}=await lookup('searchLandmarks',{query})
    assert.equal(results[0].id,id)
    assert.equal(results[0].routePlanningAllowed,false)
    assert.ok(results[0].sources.length)
    assert.ok(!JSON.stringify(results).includes('latitude'))
  }
  const {results}=await lookup('searchLandmarks',{query:'شو الفرق بين المسجد الأقصى وقبة الصخرة؟'})
  assert.equal(results.find(x=>x.id==='dome-of-rock').parentPlaceId,'al-aqsa')
  assert.ok(results.some(x=>x.id==='al-aqsa'))
})
test('budget limits and opt-in nearby results without coordinates',async()=>{
  const prices=await lookup('getReferencePrices',{budget:100})
  assert.ok(prices.results.length&&prices.results.every(x=>x.rangeILS.max<=100))
  assert.match((await lookup('getNearbyPlaces',{query:'شو في مطاعم قريبة مني؟'},ctx)).notice,/not shared/)
  const nearby=await lookup('getNearbyPlaces',{query:'مطاعم'},{...ctx,point:[31.78,35.23]})
  assert.equal(nearby.results.length,1)
  assert.equal(nearby.results[0].location,undefined)
  assert.equal((await lookup('searchRestaurants',{},ctx)).results.length,1)
})
test('journey allowlist, unverified hours and conversation language',async()=>{
  const info=safeContext({selected:'gate',email:'private',journey:{budget:100,current:'aqsa',remaining:['dome','private'],interests:['history','private']}},[])
  assert.equal(info.journey.remaining.length,1)
  assert.ok(!JSON.stringify(info).includes('private'))
  const data=await lookup('getLandmarkDetails',{},{info})
  assert.match(data.notice,/Hours.*unknown/)
  assert.equal(data.results[0].id,'damascus-gate')
  assert.match(liveConfig('Puck','en',info).systemInstruction,/Switch immediately/)
  assert.equal(tools.length,9)
})

async function fixture(t,maxMs){
  const origin='http://localhost:5174'
  const frame=Promise.withResolvers()
  let callbacks,closed=0,frames=0,responses,connections=0
  const relay=createVoiceRelay({config:{geminiApiKey:'fixture'},repository,maxMs,
    connect:async(_,config,cb)=>{
      assert.equal(config.responseModalities[0],'AUDIO')
      callbacks=cb;connections++
      return {sendClientContent(){},sendRealtimeInput(){frames++;frame.resolve()},sendToolResponse:r=>{responses=r},close:()=>closed++}
    }})
  const app=express()
  app.post('/api/voice/ticket',relay.ticket)
  const server=app.listen(0,'127.0.0.1')
  relay.attach(server)
  await once(server,'listening')
  t.after(()=>{relay.close();server.close()})
  const base='127.0.0.1:'+server.address().port
  const issue=(value=origin)=>fetch('http://'+base+'/api/voice/ticket',{method:'POST',headers:{origin:value}})
  const r=await issue()
  const cookie=r.headers.get('set-cookie').split(';')[0]
  const {token}=await r.json()
  const open=(value=origin,c=cookie)=>new WebSocket('ws://'+base+'/api/voice/live',{origin:value,headers:{cookie:c}})
  const start=async()=>{
    const ws=open()
    await once(ws,'open')
    ws.send(JSON.stringify({token,voice:'Kore',lang:'ar',context:{}}))
    assert.equal(JSON.parse((await once(ws,'message'))[0]).type,'ready')
    return ws
  }
  return {issue,open,start,frame:frame.promise,cb:()=>callbacks,stats:()=>({closed,frames,responses,connections})}
}
test('relay rejects wrong origin, missing ownership, replay and excessive tickets',async t=>{
  const f=await fixture(t)
  assert.equal((await f.issue('https://invalid.example')).status,403)
  for(const ws of [f.open('https://invalid.example'),f.open(undefined,'quds_voice=wrong')])await once(ws,'error')
  const ws=await f.start()
  await once(f.open(),'error')
  for(let i=0;i<4;i++)assert.equal((await f.issue()).status,200)
  assert.equal((await f.issue()).status,429)
  ws.close()
  await once(ws,'close')
})
test('mock duplex audio, interruption, sources, tool callback, recovery and hangup',async t=>{
  const f=await fixture(t)
  const ws=await f.start()
  ws.send(Buffer.alloc(640))
  await f.frame
  f.cb().onmessage({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm',data:'AAAAAA=='}}]}}})
  assert.equal((await once(ws,'message'))[0].length,4)
  f.cb().onmessage({serverContent:{interrupted:true}})
  assert.equal(JSON.parse((await once(ws,'message'))[0]).type,'interrupt')
  const links=new Promise(resolve=>ws.on('message',m=>{if(JSON.parse(m).type==='sources')resolve(JSON.parse(m).links)}))
  f.cb().onmessage({toolCall:{functionCalls:[{id:'q',name:'searchLandmarks',args:{query:'gate'}}]}})
  assert.ok((await links).length)
  assert.equal(f.stats().responses.functionResponses[0].id,'q')
  assert.equal(f.stats().frames,1)
  f.cb().onclose({code:1006})
  assert.equal(JSON.parse((await once(ws,'message'))[0]).type,'recover')
  assert.equal(f.stats().connections,2)
  ws.send(JSON.stringify({type:'end'}))
  await once(ws,'close')
  assert.equal(f.stats().closed,2)
})
test('relay enforces duration',async t=>{
  const f=await fixture(t,150)
  const ws=await f.start()
  assert.equal(JSON.parse((await once(ws,'message'))[0]).code,'limit')
  await once(ws,'close')
  assert.equal(f.stats().closed,1)
})
test('quota ends without retry',async t=>{
  const f=await fixture(t)
  const ws=await f.start()
  f.cb().onclose({code:1008,reason:'quota exceeded'})
  assert.equal(JSON.parse((await once(ws,'message'))[0]).code,'quota')
  await once(ws,'close')
  assert.equal(f.stats().connections,1)
})
