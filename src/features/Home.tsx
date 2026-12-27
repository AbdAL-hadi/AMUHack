import { ArrowUpRight, Box, CalendarDays, Camera, Compass, Footprints, Globe2, Landmark, MapPin, ScanLine, Sparkles, Utensils, BedDouble, Church, History, Building2, Palette, Store, Gem, Binoculars, Clock3, ArrowRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../lib/i18n'
import { api,demo } from '../lib/api'
import { categories, curated, curatedStops, dateOffset, photo } from '../lib/catalog'
import { liveDiscovery } from '../lib/http'
import { useApp,useResource } from '../lib/state'
import { DemoTag, EmptyState, ErrorState, JourneyCard, LoadingState, PlaceCard, SectionHeading } from '../components/ui'
import type { Category, Local } from '../lib/types'

const tools: { title:Local; description:Local; to:string; icon:LucideIcon; color:string }[] = [
  { title:['Explore Places','استكشف الأماكن'],description:['Find landmarks and hidden gems','معالم وأماكن تستحق الاكتشاف'], to:'/explore', icon:Compass, color:'sage' },
  { title:['Heritage Vision','عدسة التراث'],description:['Discover the story behind a sight','تعرّف إلى قصة المعلم من صورته'], to:'/vision', icon:Camera, color:'sand' },
  { title:['Fair Price Guide','دليل السعر العادل'],description:['Check prices as you shop','قارن الأسعار أثناء التسوق'], to:'/fair-price', icon:ScanLine, color:'rose' },
  { title:['Live Translation','الترجمة الفورية'],description:['Find the words to connect','تواصل بلغتك مع أهل المدينة'], to:'/translate', icon:Globe2, color:'blue' },
]
export const themeIcons: Record<Category,LucideIcon> = {
  islamic:Landmark, christian:Church, history:History, architecture:Building2, culture:Palette,
  markets:Store, food:Utensils, photo:Camera, hidden:Gem, hotel:BedDouble,
}

export default function Home() {
  const { t,lang } = useLanguage()
  const { active, places, walkingPlaces, setAssistant, catalogLoading, catalogError, reloadCatalog } = useApp()
  const upcoming = useResource(api.events.list)
  const events = upcoming.value?.filter(event => event.date >= dateOffset(0)).slice(0,3) ?? []
  const nearby = places.filter(place => ['dome','church','aqsa'].includes(place.id))
  return <>
    <section className="hero" aria-labelledby="hero-title">
      <img className="hero-image" src={photo('outlook')} alt={t('Jerusalem’s Old City from the Mount of Olives','البلدة القديمة في القدس من جبل الزيتون')} fetchPriority="high"/>
      <div className="hero-scrim"/>
      <div className="container hero-content">
        <div className="hero-kicker"><MapPin size={15}/>{t('DISCOVER JERUSALEM','اكتشف القدس')}</div>
        <h1 id="hero-title">{t('Jerusalem,','القدس،')}<br/><em>{t('your way.','بطريقتك.')}</em></h1>
        <p>{t('Ancient streets, living traditions, and a journey that’s yours. Explore Jerusalem with a personal travel companion.','أزقة عريقة وتقاليد حيّة ورحلة ترسمها بنفسك. استكشف القدس مع رفيق سفر شخصي.')}</p>
        <div className="hero-actions">
          <Link className="button gold" to="/trips/new"><CalendarDays size={18}/>{t('Plan My Stay','خطّط لإقامتي')}</Link>
          <Link className="button ghost" to="/journeys/new"><Footprints size={18}/>{t('Create a Day Journey','أنشئ رحلة ليوم واحد')}</Link>
        </div>
        <button className="hero-assistant" onClick={() => setAssistant({})}><Sparkles size={16}/>{t('Ask the AI assistant','اسأل المساعد الذكي')}<ArrowRight size={15} className="directional"/></button>
      </div>
    </section>
    <div className="container home-sections">
      <section>
        <SectionHeading title={['Your travel toolkit','أدوات رحلتك']}/>
        <div className="tool-grid">{tools.map(tool => <Link className="tool-card" to={tool.to} key={tool.to}>
          <span className={'tool-icon ' + tool.color}><tool.icon size={22} strokeWidth={1.8}/></span>
          <div><h3>{t(tool.title)}</h3><p>{t(tool.description)}</p></div><ArrowUpRight className="tool-arrow" size={17}/>
        </Link>)}</div>
      </section>
      {active && <section><SectionHeading title={['Continue your journey','تابع رحلتك']} to="/journeys" link={['My journeys','رحلاتي']}/><div className="card-grid"><JourneyCard journey={active}/></div></section>}
      <section>
        <SectionHeading title={['Curated journeys','رحلات مختارة']} description={['Thoughtfully chosen routes through the heart of Jerusalem.','مسارات مختارة بعناية في قلب القدس.']} to="/journeys" link={['All journeys','كل الرحلات']}/>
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
      <section><SectionHeading title={['Nearby attractions','معالم قريبة']} to="/map" link={['Open map','افتح الخريطة']}/>
        {catalogLoading ? <LoadingState/> : catalogError ? <ErrorState message={catalogError} retry={reloadCatalog}/> : nearby.length ?
          <div className="card-grid">{nearby.map(place => <PlaceCard key={place.id} place={place}/>)}</div> : <EmptyState title={['No featured places available','لا توجد أماكن مميزة متاحة']}/>}</section>
      <section><SectionHeading title={['Explore by theme','اكتشف حسب اهتماماتك']}/>
        <div className="theme-grid">{(Object.keys(categories) as Category[]).filter(theme => theme !== 'hotel').map(theme => {
          const Icon = themeIcons[theme]
          return <Link className="theme-card" key={theme} to={'/explore?category=' + theme}><Icon size={22}/>{t(categories[theme])}</Link>
        })}</div>
      </section>
      <section><SectionHeading title={['Palestine tourism catalog','دليل السياحة في فلسطين']}/>
        <div className="theme-grid">
          <Link className="theme-card" to="/catalog/hotels"><BedDouble size={21}/>{t('Hotels','الفنادق')}</Link>
          <Link className="theme-card" to="/catalog/restaurants"><Utensils size={21}/>{t('Restaurants','المطاعم')}</Link>
          <Link className="theme-card" to="/catalog/local-shops"><Store size={21}/>{t('Local shops','متاجر محلية')}</Link>
          <Link className="theme-card" to="/catalog/fair-prices"><ScanLine size={21}/>{t('Reference prices','الأسعار المرجعية')}</Link>
        </div>
      </section>
      {!liveDiscovery && <section><SectionHeading title={['Eat and stay local','طعام وإقامة محلية']} to="/explore?category=food" link={['Explore options','استكشف الخيارات']}/>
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
        <Link to="/tour" className="editorial-card" style={{ backgroundImage:'url(' + photo('outlook') + ')' }}><Box/><h2>{t('Virtual Old City','البلدة القديمة افتراضياً')}</h2><span>{t('Open the 3D tour','افتح الجولة ثلاثية الأبعاد')} <ArrowUpRight size={17}/></span></Link>
      </section>
      <footer className="home-footer"><Link to="/credits">{t('Sources and photo credits','المصادر وحقوق الصور')}</Link>{demo && !liveDiscovery && <DemoTag/>}</footer>
    </div>
  </>
}
