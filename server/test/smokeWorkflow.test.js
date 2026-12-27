// Isolated contract regression: real HTTP routes and voice relay, synthetic model
// responses and in-memory repositories. Never contacts Atlas or external AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {createApp} from '../src/app.js'
import {realPlaces,realEdges} from '../src/data/realDataset.js'
import {readTeamCatalog} from '../src/services/teamCatalogService.js'
import {createAiRecommendationService} from '../src/services/aiRecommendationService.js'
import {createHeritageVisionService} from '../src/services/heritageVisionService.js'
import {createProductVisionService} from '../src/services/productVisionService.js'
import {createFairPriceService} from '../src/services/fairPriceService.js'
import {createVoiceRelay} from '../src/services/voiceRelay.js'
test('isolated smoke workflow checks catalog, both planners, image upload and voice relay', {timeout:30000}, async t => {
const catalog=await readTeamCatalog()
const places=realPlaces.map((p,i)=>({...p,id:String(i+1).padStart(24,'0'),placeType:p.placeType||'attraction',mapVisibility:true,openingHours:null,datasetVersion:'real-v1'}))
const planningData={places,routeEdges:realEdges.map(e=>({...e,fromPlaceId:places[e.from].id,toPlaceId:places[e.to].id}))}
const placeRepository={listPublished:async()=>({data:places}),findPublishedByIdentifier:async id=>({data:places.find(p=>p.id===id||p.slug===id)})}
const response=x=>new Response(JSON.stringify(x))
const aiRecommendationService=createAiRecommendationService({aiProvider:'gemini',geminiApiKey:'fixture'},{fetchImpl:async(_,opts)=>{
 const prompt=JSON.parse(opts.body).contents[0].parts[0].text
 const c=JSON.parse(prompt.split('\n').at(-1).slice('Candidates: '.length))
 const x=prompt.includes('Create exactly')?{days:[{day:1,theme:'Theme 1',interests:['history'],placeIds:c.slice(0,2).map(p=>p.id)},{day:2,theme:'Theme 2',interests:['history'],placeIds:c.slice(2,4).map(p=>p.id)}]}:{placeIds:c.slice(0,3).map(p=>p.id)}
 return response({candidates:[{content:{parts:[{text:JSON.stringify(x)}]}}]})
}})
const visionConfig={heritageVisionProvider:'openai-compatible',heritageVisionEndpoint:'https://fixture.invalid',heritageVisionApiKey:'fixture'}
const visionFetch=x=>async()=>response({choices:[{message:{content:JSON.stringify(x)}}]})
const heritageVisionService=createHeritageVisionService(visionConfig,{fetchImpl:visionFetch({status:'identified',matchType:'exact',category:'landmark',subject:{en:'Dome of the Rock',ar:'قبة الصخرة'},confidence:.88,confidenceLabel:'high',observations:['fixture'],explanation:{en:'Synthetic test result',ar:'نتيجة اختبار'},heritageRelevance:{en:'Synthetic',ar:'اختبار'},visibleText:[],limitations:['Test only'],retakeHint:{en:'',ar:''}})})
const productVisionService=createProductVisionService(visionConfig,{fetchImpl:visionFetch({recognized:true,productName:'Ain Asia Water 250ml',brand:'Ain Asia',category:'beverage',subcategory:'water',productType:'branded',estimatedSize:{value:250,unit:'ml'},confidence:.9,reason:'Synthetic test result'})})
const origin='http://127.0.0.1:5173'
const relay=createVoiceRelay({config:{geminiApiKey:'fixture',clientOrigin:origin},repository:placeRepository,connect:async(_,config,cb)=>{
 const audio=()=>cb.onmessage({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm',data:Buffer.alloc(640).toString('base64')}}]},turnComplete:true}})
 return {sendClientContent(){setTimeout(audio,20)},sendRealtimeInput(x){if(x.text)setTimeout(()=>cb.onmessage({toolCall:{functionCalls:[{id:'fixture-id',name:'searchLandmarks',args:{query:'Damascus Gate'}}]}}),20)},sendToolResponse(){setTimeout(audio,20)},close(){}}
}})
const app=createApp({voiceTicket:relay.ticket,isDatabaseReady:async()=>true,clientOrigin:origin,placeRepository,journeyRepository:{getPlanningData:async()=>planningData},catalogRepository:{list:async(kind,{page,limit})=>({data:catalog[kind].slice((page-1)*limit,page*limit),total:catalog[kind].length,page,limit})},aiRecommendationService,heritageVisionService,productVisionService,fairPriceService:createFairPriceService({teamRecords:catalog['fair-prices']})})
const server=app.listen(0,'127.0.0.1');
relay.attach(server);
t.after(async()=>{relay.close(); await new Promise(resolve=>server.close(resolve));});
await once(server,'listening');
const path = rel => fileURLToPath(new URL(rel, import.meta.url));
let result;
try {
  result = await promisify(execFile)(process.execPath, [
    path('../src/scripts/liveSmoke.js'),
    '--base=http://127.0.0.1:'+server.address().port,
    '--origin='+origin, '--heritage-image='+path('../../public/photos/dome.jpg'),
    '--product-image='+path('../../public/photos/product.jpg'), '--voice',
  ], {timeout:20000});
  assert.fail('Image checks must remain REVIEW, never automatically count as real recognition');
} catch (error) {
  assert.equal(error.code,2, error.stdout || error.message);
  result = error;
}
const summary = result.stdout;
assert.match(summary,/PASS Health \+ catalog:.*hotels=10, restaurants=20, local-shops=15, fair-prices=30/);
assert.match(summary,/PASS AI day planner:/);
assert.match(summary,/PASS AI multi-day planner:/);
assert.match(summary,/REVIEW AI heritage scanner:/);
assert.match(summary,/REVIEW AI fair-price scanner:/);
assert.match(summary,/PASS Gemini Live voice relay:/);
assert.doesNotMatch(summary,/^FAIL /m);
});

