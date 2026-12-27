import landmarks from '../data/voiceLandmarks.json' with { type: 'json' }
import guide from '../data/fairPrices.json' with { type: 'json' }
import prices from '../../../data/fair_prices.json' with { type: 'json' }
import shops from '../../../data/local_shops.json' with { type: 'json' }
import hotels from '../../../data/hotels.json' with { type: 'json' }
import restaurants from '../../../data/restaurants.json' with { type: 'json' }

const aliases = {
  'damascus-gate':['gate','damascus-gate-bab-al-amud','باب العامود','باب العمود','Bab al Amud'],
  'al-aqsa':['aqsa','al-aqsa-mosque-al-haram-al-sharif','الأقصى','الحرم الشريف','al aqsa mosque'],
  'dome-of-rock':['dome','dome-of-the-rock','قبة الصخرة','Dome of the Rock'],
  'holy-sepulchre':['church','church-of-the-holy-sepulchre','كنيسة القيامة','Holy Sepulchre'],
  'mount-of-olives':['جبل الزيتون','Mount of Olives'],
  'qattanin-market':['market','souq-al-qattanin-cotton-merchants-market','Souq Al Qattanin','سوق القطانين'],
  'via-dolorosa':['via','via-dolorosa-jerusalem'],
  'cardo':['jerusalem-cardo'],
  'jerusalem-old-city':['تاريخ القدس','Jerusalem history','البلدة القديمة','Old City'],
}
const norm = s => String(s??'').toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/ة/g,'ه').replace(/[^\p{L}\d]+/gu,' ').trim()
const names = x => [x.name?.ar,x.name?.en,x.id,x.slug,...(x.aliases||[]),...(aliases[x.id]||[])]
function score(q, row) {
  return Math.max(0,...names(row).filter(Boolean).map(norm).map(n=>{
    if(n===q) return 1000
    if(n.length>=4 && q.includes(n)) return 100+n.length
    return q.length>=3 && n.includes(q) ? 20 : 0
  }))
}
function match(rows,q,limit=3) {
  if(!q) return rows.slice(0,limit)
  return rows.map(row=>({row,rank:score(q,row)})).filter(x=>x.rank)
    .sort((a,b)=>b.rank-a.rank).slice(0,limit).map(x=>x.row)
}
const source = url => url ? [{url,title:'Source'}] : []
const brief = p => ({slug:p.slug,name:p.name,description:p.description,sources:source(p.websiteUrl)})
const products = [
  ...guide.products.map(p=>({id:p.id,name:{ar:p.nameAr,en:p.nameEn},aliases:p.aliases,rangeILS:p.fairPriceRangeNis,region:guide.meta.market,sources:source(guide.meta.sources[p.sourceId]?.url)})),
  ...prices.map(p=>({id:p.id,name:p.name,aliases:p.keywords,rangeILS:p.priceRange,region:p.region,unit:p.unit,confidence:p.confidence,sources:source(p.sources[0])})),
]
const descriptions = {
  searchLandmarks:'Look up a landmark by Arabic or English name. For Jerusalem history use Jerusalem history. For comparisons query each site.',
  getLandmarkDetails:'Find historical details and sources by exact name or ID. Omit query for selected place. No live hours or routing.',
  searchRestaurants:'Jerusalem restaurants. Optional business name, or an explicit other city for regional catalog.',
  searchHotels:'Jerusalem hotels. Optional business name, or an explicit other city for regional catalog.',
  searchShops:'Regional Palestinian shops by name or city, outside Jerusalem only.',
  getReferencePrices:'Online product reference prices in ILS. Use a product name like water, not a whole question. Optional budget.',
  getEvents:'Upcoming published events. Demo entries are not actual events.',
  getCurrentJourney:'Read selected place and current journey, interests, budget and remaining stops. No edits.',
  getNearbyPlaces:'Nearby based on explicit GPS opt-in only. Set query to restaurant, hotel or leave blank. No directions.',
}
export const tools = Object.entries(descriptions).map(([name,description])=>({
  name,description,parameters:{type:'OBJECT',properties:{query:{type:'STRING'},budget:{type:'NUMBER'}}},
}))

const allowedInterests = new Set('islamic christian history architecture culture markets food photo hidden hotel'.split(' '))
export function safeContext(raw={},places=[]) {
  const ids=new Map(places.filter(x=>x.dataMode==='verified').map(x=>[x.slug,x.name]))
  const resolve=id=>ids.get(id)??landmarks.find(x=>x.id===id||aliases[x.id]?.includes(id))?.name
  const journey=raw.journey
  return {selected:resolve(raw.selected),journey:journey ? {
    current:resolve(journey.current),remaining:Array.isArray(journey.remaining)?journey.remaining.slice(0,16).map(resolve).filter(Boolean):[],
    interests:Array.isArray(journey.interests)?journey.interests.filter(x=>allowedInterests.has(x)).slice(0,10):[],
    budgetILS:Number.isFinite(journey.budget)?journey.budget:undefined,
  }:null}
}

export function createKnowledge(repository,Event) {
  return async function lookup(name,args={},ctx={}) {
    const q=norm(String(args.query??'').slice(0,120))
    const places=(ctx.places||[]).filter(p=>p.dataMode==='verified')
    const info=ctx.info||{}
    if(name==='getCurrentJourney') return info
    if(name==='searchLandmarks'||name==='getLandmarkDetails'){
      const term=q||norm(info.selected?.en||info.journey?.current?.en||'Jerusalem history')
      let rows=match(landmarks,term,name==='getLandmarkDetails'?1:3)
      if(!rows.length && ['القدس','jerusalem'].includes(term)) rows=match(landmarks,'jerusalem history')
      const results=rows.map(({id,name,city,description,parentPlaceId,coverage,sources,conditionStatus,visitStatus})=>
        ({id,name,city,description,parentPlaceId,coverage,sources:sources.slice(0,3),conditionStatus,visitStatus,routePlanningAllowed:false}))
      const local=match(places,term,1)[0]
      const slug=rows.length ? aliases[rows[0].id]?.find(id=>places.some(p=>p.slug===id)) : local?.slug
      if(slug){
        const record=(await repository.findPublishedByIdentifier(slug))?.data
        if(record?.dataMode==='verified') results.push({name:record.name,description:record.detailedDescription||record.description,
          facts:record.content?.flatMap(c=>c.facts.map(f=>f.text)).slice(0,3),sources:record.sources?.slice(0,3).map(({title,url})=>({title,url}))})
      }
      return {results,notice:'Historical context only. Hours, fees and current access unknown. No routing.'}
    }
    if(name==='getReferencePrices'){
      const budget=args.budget??info.journey?.budgetILS
      const rows=products.filter(p=>!Number.isFinite(budget)||p.rangeILS?.max<=budget)
      return {results:match(rows,q).map(({aliases,...p})=>p),notice:'Regional online examples, not Jerusalem shop prices. Confirm locally.'}
    }
    if(name==='getEvents'){
      const events=await Event.find({status:'published',endsAt:{$gte:new Date()}}).sort({startsAt:1}).limit(5).lean()
      return {results:events.filter(e=>!e.seedKey?.startsWith('demo-')).map(({titleAr,titleEn,locationName,startsAt})=>({titleAr,titleEn,locationName,startsAt})),notice:'Demo events excluded.'}
    }
    if(name==='getNearbyPlaces'){
      if(!ctx.point) return {notice:'Location not shared. Ask for a neighborhood or offer opt-in.'}
      const [lat,lng]=ctx.point
      const type=/restaurant|food|مطعم|مطاعم/.test(q)?'restaurant':/hotel|فندق|فنادق/.test(q)?'hotel':null
      const results=places.filter(p=>p.location?.coordinates&&(!type||p.placeType===type)).map(p=>{
        const [x,y]=p.location.coordinates
        return {...brief(p),approxKm:Math.round(Math.hypot((y-lat)*111,(x-lng)*94)*10)/10}
      }).filter(p=>p.approxKm<=3).sort((a,b)=>a.approxKm-b.approxKm).slice(0,3)
      return {results,notice:'Approximate straight-line proximity only. Never give directions.'}
    }
    if(['searchRestaurants','searchHotels','searchShops'].includes(name)){
      const type=name==='searchRestaurants'?'restaurant':name==='searchHotels'?'hotel':'shop'
      const regional=type==='restaurant'?restaurants:type==='hotel'?hotels:shops
      const term=['jerusalem','القدس','restaurants','hotels','مطاعم','فنادق'].includes(q)?'':q
      const local=match(places.filter(p=>p.placeType===type&&p.datasetVersion==='hospitality-v1'),term)
      if(type!=='shop'&&(!term||local.length)) return {city:'Jerusalem',results:local.map(brief),notice:'Hours, prices, availability and proximity unknown.'}
      return {notice:'Outside Jerusalem. Never call these nearby Jerusalem options.',results:match(regional.map(p=>({...p,aliases:[p.address]})),term)
        .map(p=>({name:p.name,address:p.address,sources:source(p.sources[0])}))}
    }
    return {error:'Unknown tool'}
  }
}
