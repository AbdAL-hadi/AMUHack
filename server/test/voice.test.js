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

async function fixture(t,maxMs,{origin='http://localhost:5174',config={},ticketHeaders={}}={}){
  const frame=Promise.withResolvers()
  let callbacks,closed=0,frames=0,responses,connections=0
  const relay=createVoiceRelay({config:{geminiApiKey:'fixture',...config},repository,maxMs,
    connect:async(_,config,cb)=>{
      assert.equal(config.responseModalities[0],'AUDIO')
      callbacks=cb;connections++
      return {sendClientContent(){},sendRealtimeInput(){frames++;frame.resolve()},sendToolResponse:r=>{responses=r},close:()=>closed++}
    }})
  const app=express()
  app.post('/api/voice/ticket',(req,res)=>{
    if(req.headers.cookie?.includes('qudspath_session=test-session'))req.auth={userId:'fixture-visitor'}
    relay.ticket(req,res)
  })
  const server=app.listen(0,'127.0.0.1')
  relay.attach(server)
  await once(server,'listening')
  t.after(()=>{relay.close();server.close()})
  const base='127.0.0.1:'+server.address().port
  const issue=(value=origin,headers={})=>fetch('http://'+base+'/api/voice/ticket',{method:'POST',headers:{origin:value,...headers}})
  const r=await issue(origin,ticketHeaders)
  const cookie=r.headers.get('set-cookie').split(';')[0]
  const {token}=await r.json()
  const open=(value=origin,c=cookie,{headers={},proof}={})=>new WebSocket(
    'ws://'+base+'/api/voice/live',proof?['palestinepath-voice-v1','ticket.'+proof]:[],
    {origin:value,headers:{cookie:c,...headers}},
  )
  const start=async()=>{
    const ws=open()
    await once(ws,'open')
    ws.send(JSON.stringify({token,voice:'Kore',lang:'ar',context:{}}))
    assert.equal(JSON.parse((await once(ws,'message'))[0]).type,'ready')
    return ws
  }
  return {issue,open,start,cookie,token,frame:frame.promise,cb:()=>callbacks,stats:()=>({closed,frames,responses,connections})}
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

const renderOrigin='https://palestinepath.onrender.com'
const customOrigin='https://palestinepath.example'
const render={onRender:true,secureCookies:true,clientOrigins:[renderOrigin,customOrigin]}
const expectForbidden=async ws=>assert.match((await once(ws,'error'))[0].message,/403/)

test('Render prefers the visitor address when proxy chains differ and still rejects a different visitor',async t=>{
  const log=t.mock.method(console,'info',()=>{})
  const f=await fixture(t,undefined,{origin:renderOrigin,config:render,ticketHeaders:{
    'cf-connecting-ip':'198.51.100.7','x-forwarded-for':'192.0.2.1, 10.0.0.1',
  }})
  await expectForbidden(f.open(undefined,undefined,{proof:f.token,headers:{
    'cf-connecting-ip':'198.51.100.8','x-forwarded-for':'198.51.100.7, 10.0.0.1',
  }}))
  const ws=f.open(undefined,undefined,{headers:{
    'true-client-ip':'198.51.100.7','x-forwarded-for':'192.0.2.2, 10.0.0.2',
  }})
  await once(ws,'open')
  ws.close()
  await once(ws,'close')
  const entries=log.mock.calls.map(call=>call.arguments[0])
  assert.deepEqual(entries,['[voice] upgrade-rejected client-address'])
})

test('Render proxy changes require the upgrade proof without bypassing the cookie, origin, or account session',async t=>{
  const log=t.mock.method(console,'info',()=>{})
  const session='qudspath_session=test-session'
  const f=await fixture(t,undefined,{origin:renderOrigin,config:render,ticketHeaders:{
    Cookie:session,'cf-connecting-ip':'198.51.100.7','x-forwarded-for':'192.0.2.1, 10.0.0.1',
  }})
  const headers={'x-forwarded-for':'192.0.2.2, 10.0.0.2'}
  const proof=f.token,cookie=f.cookie+'; '+session
  assert.equal((await f.issue(renderOrigin,{Cookie:'qudspath_session=invalid-session'})).status,401)
  await expectForbidden(f.open(customOrigin,cookie,{headers,proof}))
  await expectForbidden(f.open(undefined,session,{headers,proof}))
  await expectForbidden(f.open(undefined,f.cookie,{headers,proof}))
  await expectForbidden(f.open(undefined,cookie,{headers}))
  await expectForbidden(f.open(undefined,cookie,{headers,proof:'wrong-proof'}))
  const ws=f.open(undefined,cookie,{headers,proof})
  await once(ws,'open')
  assert.equal(ws.protocol,'palestinepath-voice-v1')
  ws.send(JSON.stringify({token:proof,voice:'Kore',lang:'en',context:{}}))
  assert.equal(JSON.parse((await once(ws,'message'))[0]).type,'ready')
  await expectForbidden(f.open(undefined,cookie,{headers,proof}))
  ws.close()
  await once(ws,'close')
  const entries=log.mock.calls.map(call=>call.arguments[0])
  assert(entries.includes('[voice] upgrade-accepted proxy-address-changed'))
  assert(entries.every(line=>!line.includes(proof)&&!line.includes(f.cookie)&&!line.includes('198.51.100.7')&&
    !line.includes('test-session')&&!line.includes(renderOrigin)))
})

test('Render upgrade proof cannot redeem a ticket at or beyond its expiration',async t=>{
  const log=t.mock.method(console,'info',()=>{})
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const f=await fixture(t,undefined,{origin:renderOrigin,config:render})
  now+=20000
  await expectForbidden(f.open(undefined,undefined,{proof:f.token}))
  assert.deepEqual(log.mock.calls.map(call=>call.arguments[0]),['[voice] upgrade-rejected ticket-expired'])
})

test('Render rate limits the verified visitor across changing proxy chains',async t=>{
  t.mock.method(console,'info',()=>{})
  const f=await fixture(t,undefined,{origin:renderOrigin,config:render,ticketHeaders:{'cf-connecting-ip':'198.51.100.7'}})
  for(let i=1;i<=5;i++) {
    const response=await f.issue(renderOrigin,{'cf-connecting-ip':'198.51.100.7','x-forwarded-for':`10.0.0.${i}`})
    assert.equal(response.status,i===5?429:200)
  }
  assert.equal((await f.issue(renderOrigin,{'cf-connecting-ip':'198.51.100.8'})).status,200)
})
