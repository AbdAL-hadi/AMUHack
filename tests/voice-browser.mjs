// Run against Vite. Both the microphone and the network relay are simulated.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try {
  const page=await browser.newPage({viewport:{width:390,height:844}})
  const failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  page.setDefaultTimeout(10000)
  await page.addInitScript(()=>{
    window.streams=[]
    navigator.mediaDevices.getUserMedia=async()=>{
      const context=new AudioContext()
      const dest=context.createMediaStreamDestination()
      const osc=context.createOscillator()
      const gain=context.createGain()
      gain.gain.value=0.01
      osc.connect(gain).connect(dest)
      osc.start()
      window.streams.push({stream:dest.stream,context,gain})
      return dest.stream
    }
  })
  await page.route('**/api/voice/ticket',route=>route.fulfill({json:{token:'test'}}))
  let socket,frames=0,hello
  await page.routeWebSocket('**/api/voice/live',ws=>{
    socket=ws
    ws.onMessage(data=>{
      if(typeof data!=='string'){if(data.length===640)frames++;return}
      const msg=JSON.parse(data)
      if(msg.token){hello=msg;ws.send(JSON.stringify({type:'ready'}))}
    })
  })
  const show=text=>page.getByText(text,{exact:true}).first().waitFor()
  const click=s=>page.locator(s).first().click()
  const ended=async()=>page.waitForFunction(()=>window.streams.every(x=>x.stream.getAudioTracks()[0].readyState==='ended'))
  await page.goto(process.env.VOICE_URL||'http://localhost:5174/')
  await click('.assistant-fab')
  await show('Start call')
  assert.equal(await page.evaluate(()=>window.streams.length),0)
  assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=390))
  await page.locator('.guide-settings select').last().selectOption('Puck')
  await click('.guide-controls .primary')
  await show('Listening')
  assert.equal(hello.voice,'Puck')
  assert.equal(hello.point,undefined)
  await page.waitForTimeout(500)
  assert.ok(frames>0)
  await click('[aria-label="Mute"]')
  await show('Microphone muted')
  assert.equal(await page.evaluate(()=>window.streams[0].stream.getAudioTracks()[0].enabled),false)
  await click('[aria-label="Unmute"]')
  socket.send(Buffer.alloc(96000))
  await show('Speaking')
  // Test local interruption before the provider acknowledges it.
  await page.waitForTimeout(160)
  assert.equal(await page.locator('.guide-stage strong').innerText(),'Speaking')
  const before=frames
  await page.evaluate(()=>{window.streams[0].gain.gain.value=0.12})
  await page.getByText('Listening',{exact:true}).waitFor({timeout:1000})
  await page.evaluate(()=>{window.streams[0].gain.gain.value=0.01})
  socket.send(Buffer.alloc(96000))
  await page.waitForTimeout(150)
  assert.equal(await page.locator('.guide-stage strong').innerText(),'Listening')
  assert.ok(frames>before)
  socket.send(JSON.stringify({type:'interrupt'}))
  socket.send(Buffer.alloc(96000))
  await show('Speaking')
  socket.send(JSON.stringify({type:'turn'}))
  await click('.guide-orb')
  await show('Listening')
  socket.send(Buffer.alloc(96000))
  await show('Speaking')
  socket.send(JSON.stringify({type:'interrupt'}))
  await show('Listening')
  for(const text of ['يا هلا فيك بِالْ','أُدْس!'])socket.send(JSON.stringify({type:'caption',role:'guide',text}))
  await show('يا هلا فيك بالقدس!')
  socket.send(JSON.stringify({type:'sources',links:[{url:'https://example.org/',title:'Reference'}]}))
  await page.locator('.guide-caption').waitFor()
  await page.locator('.guide-call a[href="https://example.org/"]').waitFor()
  await click('.guide-end')
  await ended()
  await page.keyboard.press('Escape')
  await click('.language-button')
  await click('.assistant-fab')
  await show('ابدأ المكالمة')
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl')
  await click('.guide-controls .primary')
  await show('المرشد بستمع إلك')
  await page.keyboard.press('Escape')
  await ended()
  await click('.assistant-fab')
  await click('.guide-controls .primary')
  await show('المرشد بستمع إلك')
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  await ended()
  assert.deepEqual(failures,[])
  console.log('PASS mock voice UI, real AudioWorklet frames, interruption, captions, sources, mute, cleanup on end/escape/pagehide, RTL')
}finally{await browser.close()}
