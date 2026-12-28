import { ArrowUpRight, Box, CalendarDays, Camera, Compass, Footprints, Globe2, Landmark, MapPin, ScanLine, Sparkles, Utensils, BedDouble, Church, History, Building2, Palette, Store, Gem, Binoculars, Clock3, ArrowRight, Map as MapIcon, type LucideIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '../lib/i18n'
import { api,demo } from '../lib/api'
import { categories, curated, curatedStops, dateOffset, photo } from '../lib/catalog'
import { loadNationalCatalog } from '../lib/nationalLandmarks'
import { liveDiscovery } from '../lib/http'
import { useApp,useResource } from '../lib/state'
import { DemoTag, EmptyState, ErrorState, JourneyCard, LoadingState, PlaceCard, SectionHeading } from '../components/ui'
import type { Category, Local } from '../lib/types'

const tools: { title:Local; description:Local; to:string; icon:LucideIcon; color:string }[] = [
  { title:['Explore Places','استكشف الأماكن'],description:['Find landmarks and hidden gems','معالم وأماكن تستحق الاكتشاف'], to:'/explore', icon:Compass, color:'sage' },
  { title:['Heritage Vision','عدسة التراث'],description:['Discover the story behind a sight','تعرّف إلى قصة المعلم من صورته'], to:'/vision', icon:Camera, color:'sand' },
  { title:['Fair Price Guide','دليل السعر العادل'],description:['Check prices as you shop','قارن الأسعار أثناء التسوق'], to:'/fair-price', icon:ScanLine, color:'rose' },
  { title:['Live Translation','الترجمة الفورية'],description:['Find the words to connect','تواصل بلغتك مع أهل البلد'], to:'/translate', icon:Globe2, color:'blue' },
]
export const themeIcons: Record<Category,LucideIcon> = {
  islamic:Landmark, christian:Church, history:History, architecture:Building2, culture:Palette,
  markets:Store, food:Utensils, photo:Camera, hidden:Gem, hotel:BedDouble,
}

// The destination photos are historical / editorial references, not live views.
const destinations = [
  { governorate:'Nablus', image:'nablus', caption:['Old town · 2018','البلدة القديمة · 2018'] },
  { governorate:'Bethlehem', image:'bethlehem', caption:['City view · 2012','إطلالة على المدينة · 2012'] },
  { governorate:'Hebron', image:'hebron', caption:['Old town · 2015','البلدة القديمة · 2015'] },
  { governorate:'Jericho', image:'jericho', caption:['Tell es-Sultan · archive','تل السلطان · أرشيف'] },
  { governorate:'Ramallah and Al-Bireh', image:'ramallah', caption:['Ramallah hills · 2022','تلال رام الله · 2022'] },
  { governorate:'Deir al-Balah', image:'deir-al-balah', caption:['Gaza coast · 2010 archive','ساحل غزة · أرشيف 2010'] },
] as const

export default function Home() {
  const { t,lang } = useLanguage()
  const { active, places, walkingPlaces, setAssistant, catalogLoading, catalogError, reloadCatalog } = useApp()
  const navigate = useNavigate()
  const national = useResource(loadNationalCatalog)
  const records = national.value?.records ?? []
  const governorates = Array.from(new Map(records.map(record => [record.location.governorate.en, record.location.governorate.ar]))).sort(([a],[b]) => a.localeCompare(b))
  const upcoming = useResource(api.events.list)
  const events = upcoming.value?.filter(event => event.date >= dateOffset(0)).slice(0,3) ?? []
  const nearby = places.filter(place => ['dome','church','aqsa'].includes(place.id))
  return <>
    <section className="hero national-home-hero" aria-labelledby="hero-title">
      <img className="hero-image" src="/images/palestine/ramallah.webp" alt={t('Palestinian hills viewed from Ramallah, 2022','تلال فلسطين من رام الله، 2022')} fetchPriority="high"/>
      <div className="hero-scrim"/>
      <div className="container hero-content">
        <div className="hero-kicker"><Compass size={15}/>{t('YOUR AI TRAVEL COMPANION','رفيقك السياحي الذكي')}</div>
        <h1 id="hero-title">{t('Discover','اكتشف')}<br/><em>{t('Palestine.','فلسطين.')}</em></h1>
        <p>{t('From ancient cities to the coast, explore Palestinian heritage, local culture and hidden gems with your AI guide.','من المدن العريقة إلى الساحل، اكتشف تراث فلسطين وثقافتها ومعالمها مع مرشدك الذكي.')}</p>
        <div className="hero-actions">
          <Link className="button gold" to="/map"><MapIcon size={18}/>{t('Explore the map','استكشف الخريطة')}</Link>
          <button className="button ghost" onClick={() => setAssistant({})}><Sparkles size={18}/>{t('Ask AI guide','اسأل المرشد')}</button>
        </div>
        <span className="national-photo-caption"><MapPin size={12}/>{t('Ramallah hills · 2022','تلال رام الله · 2022')}</span>
      </div>
    </section>
    <div className="container home-sections national-home-sections">
      <section className="national-destinations" aria-label={t('Explore by governorate','استكشف حسب المحافظة')}>
        {national.loading ? <LoadingState/> : national.error ? <ErrorState message={national.error} retry={national.retry}/> : <>
          <div className="national-home-stats">
            <div><Landmark size={20}/><strong>{records.length}</strong><span>{t('Landmarks','معلم')}</span></div>
            <div><MapPin size={20}/><strong>{governorates.length}</strong><span>{t('Governorates','محافظة')}</span></div>
            <Link to="/map" aria-label={t('Open Palestine map','افتح خريطة فلسطين')}><MapIcon size={21}/><span>{t('View map','الخريطة')}</span><ArrowUpRight size={15}/></Link>
          </div>
          <SectionHeading title={['Where to explore?','وين بدك تستكشف؟']} description={['Explore heritage by governorate, from the West Bank to Gaza.','استكشف التراث حسب المحافظة، من الضفة الغربية إلى قطاع غزة.']} />
          <div className="national-city-grid">
            {destinations.flatMap(destination => {
              const matching = records.filter(record => record.location.governorate.en === destination.governorate)
              if (!matching.length) return []
              const name = matching[0].location.governorate
              return <Link className="national-city-card" key={destination.governorate} to={'/explore?governorate='+encodeURIComponent(destination.governorate)}>
                <img src={'/images/palestine/'+destination.image+'.webp'} alt={t(destination.caption[0],destination.caption[1])} loading="lazy"/>
                <div className="national-city-caption"><h3>{t(name.en,name.ar)}</h3><p>{matching.length} {t('landmarks','معلم')}</p><small>{t(destination.caption[0],destination.caption[1])}</small></div>
                <ArrowUpRight className="national-city-arrow" size={17}/>
              </Link>
            })}
          </div>
          <label className="national-governorate-picker"><span>{t('Browse all governorates','تصفّح جميع المحافظات')}</span><select value="" onChange={event=>{if(event.target.value) navigate('/explore?governorate='+encodeURIComponent(event.target.value))}}>
            <option value="">{t('Choose a governorate','اختر محافظة')}</option>
            {governorates.map(([en,ar]) => <option key={en} value={en}>{t(en,ar)}</option>)}
          </select></label>
          <Link className="button outline national-all-link" to="/explore"><Compass size={18}/>{t('Browse all landmarks','تصفّح كل المعالم')}</Link>
          {national.value?.source==='snapshot' && <p className="meta">{t('Showing the saved reference catalog.','يتم عرض الدليل المرجعي المحفوظ.')}</p>}
          <p className="meta">{t('Archive photos and reference locations; present conditions and access are unverified.','صور أرشيفية ومواقع مرجعية؛ الحالة الحالية وإمكانية الوصول غير مؤكدتين.')}</p>
        </>}
      </section>
      <section>
        <SectionHeading title={['Your travel toolkit','أدوات رحلتك']}/>
        <div className="tool-grid">{tools.map(tool => <Link className="tool-card" to={tool.to} key={tool.to}>
          <span className={'tool-icon ' + tool.color}><tool.icon size={22} strokeWidth={1.8}/></span>
          <div><h3>{t(tool.title)}</h3><p>{t(tool.description)}</p></div><ArrowUpRight className="tool-arrow" size={17}/>
        </Link>)}</div>
      </section>
      <section><SectionHeading title={['Palestine tourism catalog','دليل السياحة في فلسطين']}/>
        <div className="theme-grid">
          <Link className="theme-card" to="/catalog/hotels"><BedDouble size={21}/>{t('Hotels','الفنادق')}</Link>
          <Link className="theme-card" to="/catalog/restaurants"><Utensils size={21}/>{t('Restaurants','المطاعم')}</Link>
          <Link className="theme-card" to="/catalog/local-shops"><Store size={21}/>{t('Local shops','متاجر محلية')}</Link>
          <Link className="theme-card" to="/catalog/fair-prices"><ScanLine size={21}/>{t('Reference prices','الأسعار المرجعية')}</Link>
        </div>
      </section>
      <section className="national-jerusalem-pilot">
        <Link className="national-pilot-cover" to="/map?scope=jerusalem">
          <img src={photo('outlook')} alt={t('Jerusalem Old City','البلدة القديمة في القدس')} loading="lazy"/>
          <div><span>{t('AI walking experience','تجربة المشي الذكية')}</span><h2>{t('Start in Jerusalem','ابدأ من القدس')}</h2></div>
          <ArrowUpRight size={22}/>
        </Link>
        <p>{t('Personalized walking routes and multi-day planning are currently available in Jerusalem.','تتوفر حاليًا المسارات المخصصة والتخطيط لعدة أيام في القدس.')}</p>
        <div className="national-pilot-actions">
          <Link className="button primary" to="/journeys/new"><Footprints size={18}/>{t('Plan a day','خطّط ليوم')}</Link>
          <Link className="button outline" to="/trips/new"><CalendarDays size={18}/>{t('Plan a stay','خطّط لإقامة')}</Link>
        </div>
      </section>
      {active && <section><SectionHeading title={['Continue your journey','تابع رحلتك']} to="/journeys" link={['My journeys','رحلاتي']}/><div className="card-grid"><JourneyCard journey={active}/></div></section>}
      <section>
        <SectionHeading title={['Curated Jerusalem journeys','رحلات مختارة في القدس']} description={['Thoughtfully chosen routes through the heart of Jerusalem.','مسارات مختارة بعناية في قلب القدس.']} to="/journeys" link={['All journeys','كل الرحلات']}/>
        {catalogLoading ? <LoadingState/> : catalogError ? <ErrorState message={catalogError} retry={reloadCatalog}/> : <div className="card-grid curated-grid">{curated.flatMap(item => {
          const stops = curatedStops(item,walkingPlaces,liveDiscovery)
          if (stops.length < 2) return []
          const minutes = stops.reduce((sum,place) => sum + place.minutes,0)
          return <article key={item.id} className="photo-card"><Link to={'/journeys/curated/' + item.id} className="card-photo">
            <img src={item.image} loading="lazy" alt=""/><span className="photo-label">{t(categories[item.theme])}</span></Link>
            <div className="card-body"><Link to={'/journeys/curated/' + item.id}><h3>{t(item.title)}</h3></Link><p>{t(item.description)}</p>
            <div className="meta"><span><Clock3 size={15}/>{minutes} {t('min at stops','دقيقة في المحطات')}</span><span><MapPin size={15}/>{stops.length} {t('stops','محطات')}</span></div></div>
          </article>
        })}</div>}
      </section>
      <section><SectionHeading title={['Jerusalem highlights','أبرز معالم القدس']} to="/map?scope=jerusalem" link={['Open map','افتح الخريطة']}/>
        {catalogLoading ? <LoadingState/> : catalogError ? <ErrorState message={catalogError} retry={reloadCatalog}/> : nearby.length ?
          <div className="card-grid">{nearby.map(place => <PlaceCard key={place.id} place={place}/>)}</div> : <EmptyState title={['No featured places available','لا توجد أماكن مميزة متاحة']}/>}</section>
      <section><SectionHeading title={['Jerusalem by theme','اكتشف القدس حسب اهتماماتك']}/>
        <div className="theme-grid">{(Object.keys(categories) as Category[]).filter(theme => theme !== 'hotel').map(theme => {
          const Icon = themeIcons[theme]
          return <Link className="theme-card" key={theme} to={'/explore?category=' + theme}><Icon size={22}/>{t(categories[theme])}</Link>
        })}</div>
      </section>
      {!liveDiscovery && <section><SectionHeading title={['Eat and stay in Jerusalem','طعام وإقامة في القدس']} to="/explore?category=food" link={['Explore options','استكشف الخيارات']}/>
        <div className="card-grid">{places.filter(place => place.categories.includes('food') || place.categories.includes('hotel')).map(place => <PlaceCard key={place.id} place={place}/>)}</div></section>}
      <section>
        <SectionHeading title={['Upcoming cultural events','فعاليات ثقافية قادمة']} to="/events" link={['All events','جميع الفعاليات']}/>
        {upcoming.loading ? <LoadingState/> : upcoming.error ? <ErrorState message={upcoming.error} retry={upcoming.retry}/> : events.length ?
        <div className="card-grid">{events.map(event => <Link className="panel stack event-preview" key={event.id} to={'/events/' + event.id}>
          <span className="mini-label"><CalendarDays size={16}/>{new Intl.DateTimeFormat(lang === 'ar' ? 'ar-PS':'en-GB',{ dateStyle:'medium' }).format(new Date(event.date+'T12:00:00'))}</span>
          <h3>{t(event.title)}</h3><p>{t(event.description)}</p>
        </Link>)}</div> : <EmptyState title={['No upcoming events','لا توجد فعاليات قادمة']}/>}
      </section>
      <div className="actions"><Link className="button outline" to="/communities">{t('Local communities','المجتمعات المحلية')}</Link><Link className="button outline" to="/guides">{t('Find a guide','اعثر على مرشد')}</Link></div>
      <section className="home-editorial">
        <Link to="/events" className="editorial-card" style={{ backgroundImage:'url(' + photo('market') + ')' }}><CalendarDays/><h2>{t('Cultural events','الفعاليات الثقافية')}</h2><span>{t('See what’s on','اكتشف الفعاليات')} <ArrowUpRight size={17}/></span></Link>
        <Link to="/stories" className="editorial-card" style={{ backgroundImage:'url(' + photo('church') + ')' }}><Binoculars/><h2>{t('Jerusalem Stories','حكايات القدس')}</h2><span>{t('Explore the library','استكشف المكتبة')} <ArrowUpRight size={17}/></span></Link>
        <Link to="/tour" className="editorial-card" style={{ backgroundImage:'url(' + photo('outlook') + ')' }}><Box/><h2>{t('Virtual Jerusalem','القدس افتراضياً')}</h2><span>{t('Open the 3D tour','افتح الجولة ثلاثية الأبعاد')} <ArrowUpRight size={17}/></span></Link>
      </section>
      <footer className="home-footer"><Link to="/credits">{t('Sources and photo credits','المصادر وحقوق الصور')}</Link>{demo && !liveDiscovery && <DemoTag/>}</footer>
    </div>
  </>
}
