import { useCallback,useState } from 'react'
import { Link,NavLink,useParams } from 'react-router-dom'
import { ArrowUpRight,BedDouble,MapPin,ScanLine,Search,Store,Utensils } from 'lucide-react'
import { api } from '../lib/api'
import { liveDiscovery } from '../lib/http'
import { useLanguage } from '../lib/i18n'
import { useResource } from '../lib/state'
import type { CatalogKind,Local,PriceRange,TourismRecord } from '../lib/types'
import { EmptyState,ErrorState,LoadingState,PageHeading,SourceLinks } from '../components/ui'

const catalog = {
  hotels:{ label:['Hotels','الفنادق'],icon:BedDouble },
  restaurants:{ label:['Restaurants','المطاعم'],icon:Utensils },
  'local-shops':{ label:['Local shops','المتاجر المحلية'],icon:Store },
  'fair-prices':{ label:['Reference prices','الأسعار المرجعية'],icon:ScanLine },
} satisfies Record<CatalogKind,{label:Local;icon:typeof BedDouble}>
const confidence:Record<string,Local> = {
  low:['Low','منخفضة'],medium:['Medium','متوسطة'],high:['High','عالية'],
}

export default function TourismCatalog() {
  const { kind } = useParams()
  const { t } = useLanguage()
  const active = kind && Object.hasOwn(catalog,kind) ? kind as CatalogKind : undefined
  return <div className="container page stack">
    <PageHeading title={['Palestine tourism catalog','دليل السياحة في فلسطين']}
      description={['Browse hotels, restaurants, shops, and published reference prices across Palestine.','تصفّح الفنادق والمطاعم والمتاجر والأسعار المرجعية المنشورة في فلسطين.']}/>
    <nav className="chips" aria-label={t('Catalog categories','أقسام الدليل')}>
      {Object.entries(catalog).map(([key,{label,icon:Icon}]) => <NavLink key={key} to={'/catalog/' + key} className={({isActive}) => 'chip' + (isActive ? ' selected':'')}>
        <Icon size={16}/>{t(label)}
      </NavLink>)}
    </nav>
    {!liveDiscovery ? <EmptyState title={['The live catalog is unavailable in demo mode','الدليل المباشر غير متاح في الوضع التجريبي']}/> :
      active ? <CatalogList key={active} kind={active}/> : <p>{t('Choose a category to see listings and their sources.','اختر قسماً لتصفح البيانات ومصادرها.')}</p>}
    <Link className="text-link" to="/explore">{t('Explore Jerusalem walking stops','استكشف محطات المشي في القدس')}</Link>
  </div>
}

function CatalogList({ kind }: { kind:CatalogKind }) {
  const { t } = useLanguage()
  const load = useCallback(() => api.catalog.list(kind),[kind])
  const result = useResource(load)
  const [search,setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const records = result.value?.filter(item => [ ...item.name,...(item.place ?? []),...item.keywords ].some(value => value.toLowerCase().includes(query))) ?? []
  if (result.loading) return <LoadingState/>
  if (result.error) return <ErrorState message={result.error} retry={result.retry}/>
  return <>
    <label className="search"><Search size={18}/><input type="search" value={search} onChange={event => setSearch(event.target.value)}
      aria-label={t('Search this catalog','ابحث في الدليل')} placeholder={t('Search this catalog','ابحث في الدليل')}/></label>
    {kind === 'fair-prices' && <p className="notice">{t('Reference prices reflect their source, date, and unit. Confirm the price with the seller.','تعتمد الأسعار المرجعية على المصدر والتاريخ والوحدة. تحقّق من السعر لدى البائع.')}</p>}
    {records.length ? <div className="card-grid">{records.map(item => <CatalogListing key={item.id} item={item} kind={kind}/>)}</div> :
      <EmptyState title={query ? ['No listings match your search','لا توجد نتائج مطابقة'] : ['No listings are available','لا توجد بيانات متاحة']}/>}
  </>
}

function PriceText({ price }: { price?:PriceRange }) {
  const { t,lang } = useLanguage()
  if (!price) return <>{t('Price unavailable','السعر غير متاح')}</>
  const { min,max,currency,unit } = price
  const format = (value:number) => new Intl.NumberFormat(lang === 'ar' ? 'ar-PS':'en-GB',{ maximumFractionDigits:2 }).format(value)
  const value = min === null ? t('Up to','حتى') + ' ' + format(max!) : max === null ? t('From','من') + ' ' + format(min) : min === max ? format(min) : format(min) + '–' + format(max)
  return <>{value} {currency === 'ILS' ? t('NIS','شيكل') : currency}{unit && ' / ' + unit}</>
}

function CatalogListing({ item,kind }: { item:TourismRecord; kind:CatalogKind }) {
  const { t } = useLanguage()
  const product = kind === 'fair-prices'
  const hoursExpected = kind !== 'fair-prices'
  return <article className="photo-card">
    {item.image && <div className="card-photo"><img src={item.image} alt="" loading="lazy"/></div>}
    <div className="card-body stack">
      <h3>{t(item.name)}</h3>
      {item.place && <p className="location"><MapPin size={15}/>{t(item.place)}</p>}
      {t(item.description) && <p>{t(item.description)}</p>}
      <p><strong>{product ? t('Reference price','السعر المرجعي') : kind === 'hotels' ? t('Nightly price','سعر الليلة') : t('Listed prices','الأسعار المدرجة')}</strong><br/><span><PriceText price={item.price}/></span></p>
      {hoursExpected && <p><strong>{t('Opening hours','ساعات العمل')}</strong><br/><span>{item.hours ? t(item.hours) : t('Hours unavailable','الساعات غير متاحة')}</span></p>}
      {item.confidence && <p>{t('Confidence','الثقة')} · {confidence[item.confidence] ? t(confidence[item.confidence]) : item.confidence}</p>}
      {item.verified !== undefined && <p>{item.verified ? t('Source-verified listing','سجل موثق بالمصدر') : t('Listing not verified','السجل غير موثق')}</p>}
      {item.lastVerified && <p>{t('Source checked','تاريخ مراجعة المصدر')} · <time dateTime={item.lastVerified}>{item.lastVerified}</time></p>}
      {product && item.price && <PriceComparison range={item.price}/>}
      <details className="catalog-details">
        <summary>{t('Details and sources','التفاصيل والمصادر')}</summary>
        <div className="stack">
          {(item.stars || item.cuisine || item.details.length > 0) && <p>{[item.stars ? item.stars + ' ' + t('stars','نجوم') : '',item.cuisine,...item.details].filter(Boolean).join(' · ')}</p>}
          {!product && (item.point ? <a className="text-link" target="_blank" rel="noreferrer" href={'https://www.openstreetmap.org/?mlat=' + item.point[0] + '&mlon=' + item.point[1] + '#map=16/' + item.point.join('/')}>
            {t('View location on OpenStreetMap','عرض الموقع على الخريطة المفتوحة')}<ArrowUpRight size={15}/></a> : <p>{t('Coordinates unavailable','الإحداثيات غير متاحة')}</p>)}
          {item.website && <a className="text-link" href={item.website} target="_blank" rel="noreferrer">{t('Listing website','موقع الجهة')}</a>}
          {item.phone && <p>{t('Phone','الهاتف')} · <bdi>{item.phone}</bdi></p>}
          <SourceLinks sources={item.sources}/>
        </div>
      </details>
    </div>
  </article>
}

function PriceComparison({ range }: { range:PriceRange }) {
  const { t } = useLanguage()
  const [input,setInput] = useState('')
  const offered = input.trim() ? Number(input) : NaN
  const result = range.min !== null && offered < range.min ? t('Below the published reference','أقل من السعر المرجعي المنشور') :
    range.max !== null && offered > range.max ? t('Above the published reference','أعلى من السعر المرجعي المنشور') :
    range.min !== null && range.max !== null ? t('Within the published reference','ضمن النطاق المرجعي المنشور') : t('Only one reference bound is available','يتوفر حد مرجعي واحد فقط')
  return <div className="stack">
    <label>{t('Offered price','السعر المعروض')} ({range.currency})<input type="number" min="0" step="0.01" inputMode="decimal" value={input} onChange={event => setInput(event.target.value)}/></label>
    {Number.isFinite(offered) && offered >= 0 && <p role="status">{result}</p>}
  </div>
}
