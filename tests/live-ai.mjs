import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
const bundle=await build({entryPoints:['src/lib/liveAi.ts'],bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.VITE_API_URL':'"/api"'}})
const {previewJourney,previewTrip,scanHeritage,scanPrice}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const sessions=new Map()
globalThis.sessionStorage={getItem:key=>sessions.get(key)??null,setItem:(key,value)=>sessions.set(key,value)}
const points=[31.7796,35.2326]
const place=(id,slug)=>({id,backendId:id,slug,name:[slug,slug],intro:['',''],significance:['',''],neighborhood:['',''],categories:['history'],point:points,photo:'',minutes:15,cost:5,access:'step-free',family:true,rest:false,dataMode:'verified'})
const a=place('a','a-slug'),b=place('b','b-slug'),catalog=[a,b]
const prefs={startMode:'landmark',startId:'a',endId:'',minutes:180,date:'2026-12-27',time:'09:00',budget:100,interests:['photo'],group:2,pace:'balanced',distance:3,wheelchair:false,family:false,rests:false,language:'ar',detail:'standard',audio:false,visual:false}
const journey=(p)=>({orderedStops:[{placeId:p.id,slug:p.slug,visitMinutesEstimate:20,costMinorEstimate:500}],estimatedTotalDurationMinutes:25,distanceMeters:300,geometry:{coordinates:[[35.2326,31.7796]]},recommendationSource:'ai',budgetMinor:2000})
const response=(value)=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}})
test('journey preview converts preferences, coordinates, minor currency and AI provenance',async()=>{
 globalThis.fetch=async(url,opt)=>{
   assert.equal(url,'/api/journeys/preview')
   const body=JSON.parse(opt.body)
   assert.deepEqual(body.interests,['photography'])
   assert.equal(body.budgetMinor,5000)
   assert.deepEqual(body.startCoordinates,{latitude:points[0],longitude:points[1]})
   assert.ok(body.sessionId)
   return response({data:journey(a)})
 }
 const plan=await previewJourney(prefs,false,catalog)
 assert.equal(plan.cost,10);assert.equal(plan.recommendationSource,'ai');assert.deepEqual(plan.geometry,[points])
})
test('multi-day preview posts catalog allowlist and maps unique stops',async()=>{
 globalThis.fetch=async(url,opt)=>{
   assert.equal(url,'/api/trips/preview')
   const {allowedPlaceSlugs,accommodationPreference,foodPreference,preferredLanguage}=JSON.parse(opt.body)
   assert.deepEqual(allowedPlaceSlugs,['a-slug','b-slug'])
   assert.deepEqual([accommodationPreference,foodPreference,preferredLanguage],['guesthouse','vegetarian','ar'])
   return response({data:{days:[a,b].map((p,i)=>({day:i+1,date:'2026-12-27',theme:'History',interests:['history'],journey:journey(p)})),
     hotelRecommendation:{placeId:'catalog-id',name:{en:'Guesthouse',ar:'دار ضيافة'},explanation:'Catalog match.',explanationAr:'مطابق للدليل.',costMinorEstimate:18500,unitCostMinorEstimate:18500,preferenceMatch:'matched'},
     restaurantRecommendations:[],budgetSummary:{estimatedAccommodationCostMinor:18500,estimatedFoodCostMinor:null,estimatedAttractionCostMinor:1000},plannerSource:'ai',warnings:[]}})
 }
 const trip=await previewTrip({days:2,arrival:'2026-12-27',budget:200,hours:3,hotel:'guesthouse',food:'vegetarian',interests:['history'],custom:false,themes:[]},catalog,'ar')
 assert.equal(trip.days.length,2);assert.equal(trip.costs.attractions,10);assert.equal(trip.plannerSource,'ai')
 assert.equal(trip.recommendations.hotel.unitCost,185)
 assert.equal(trip.recommendations.hotel.explanation[1],'مطابق للدليل.')
 assert.equal(trip.recommendations.hotel.placeId,undefined)
})
test('heritage multipart request and bilingual uncertain result',async()=>{
 globalThis.fetch=async(url,opt)=>{
   assert.equal(url,'/api/discovery/analyze');assert.equal(opt.body.get('preferredLanguage'),'ar')
   assert.equal(opt.body.get('currentPlaceId'),'a'); assert.equal(opt.body.get('latitude'),String(points[0]))
   assert.ok(opt.body.get('image') instanceof File)
   return response({data:{status:'uncertain',category:'gate',subject:{en:'Gate',ar:'باب'},explanation:{en:'Possible',ar:'محتمل'},heritageRelevance:{},confidence:.4,visibleText:['text'],limitations:['Verify'],retakeHint:{}}})
 }
 const result=await scanHeritage(new File(['image'],'x.png',{type:'image/png'}),{language:'ar',location:points,currentPlaceId:'a'})
 assert.equal(result.status,'uncertain');assert.equal(result.subject[1],'باب');assert.equal(result.confidence,.4)
})
test('price upload exposes only returned reference, source and date',async()=>{
 globalThis.fetch=async(url,opt)=>{
   assert.equal(url,'/api/vision/fair-price');assert.ok(opt.body.get('image') instanceof File)
   return response({recognition:{recognized:true,productName:'Soap',category:'personal_care',confidence:.9,estimatedSize:{value:150,unit:'g'}},pricing:{min:7,max:7,matchType:'published_reference',currency:'ILS'},matchedProduct:{nameEn:'Soap',nameAr:'صابون',source:'https://example.org',lastVerified:'2026-12-27',confidence:'low'},disclaimer:'Reference'})
 }
 const result=await scanPrice(new File(['image'],'x.png',{type:'image/png'}))
 assert.equal(result.status,'estimated');assert.deepEqual(result.range,[7,7]);assert.equal(result.referenceConfidence,'low');assert.equal(result.sourceUrl,'https://example.org')
})
