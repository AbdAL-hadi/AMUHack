import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MapPin, Map as MapIcon, List, Search, Compass } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import { useResource } from '../lib/state'
import { groupNationalLandmarks, loadNationalCatalog, type NationalLandmark } from '../lib/nationalLandmarks'
import { safeUrl } from '../lib/discovery'
import { EmptyState, ErrorState, LoadingState, PageHeading } from '../components/ui'
import MapView from '../components/MapView'

function LandmarkCard({record}:{record:NationalLandmark}) {
  const {t} = useLanguage()
  const location = record.location
  const source = safeUrl(location.coordinateSource)
  const quality = location.coordinateScope === 'site_reference'
    ? t('Site reference · approximate','نقطة المعلم المرجعية · تقريبية')
    : location.coordinateScope === 'locality_reference'
      ? t('Locality / area reference','نقطة مرجعية للمدينة / المنطقة')
      : t('Governorate reference only','نقطة مرجعية للمحافظة فقط')
  return <article className="panel stack national-landmark-card">
    <div><span className="meta">{t(location.governorate.en,location.governorate.ar)}</span><h3>{t(record.name.en,record.name.ar)}</h3></div>
    <p>{t(record.description.en,record.description.ar)}</p>
    <div className="national-accuracy"><MapPin size={15}/><span>{quality}</span></div>
    <details className="catalog-details">
      <summary>{t('Location & sources','الموقع والمصادر')}</summary>
      <p>{location.coordinateReferenceName}</p>
      <p className="notice">{t('Reference only — access and current conditions are unverified. Not a navigation destination.','نقطة مرجعية فقط — الوصول والوضع الحالي غير مؤكدين. لا تستخدم للملاحة.')}</p>
      {source && <a className="text-link" href={source} target="_blank" rel="noreferrer">{t('Coordinate source','مصدر الإحداثيات')}</a>}
      {record.sources.map((s,i)=>{const url=safeUrl(s.url);return url && <div key={i}><a className="text-link" href={url} target="_blank" rel="noreferrer">{s.title || s.publisher || t('Source','المصدر')}</a></div>})}
    </details>
  </article>
}

export default function NationalExplore({mapOnly=false}:{mapOnly?:boolean}) {
  const {t} = useLanguage()
  const resource = useResource(loadNationalCatalog)
  const [view,setView] = useState<'map'|'list'>(mapOnly?'map':'list')
  const [query,setQuery] = useState('')
  const [params,setParams] = useSearchParams()
  const governorate = params.get('governorate') ?? ''
  const setGovernorate = (value:string) => { const next = new URLSearchParams(params); if(value) next.set('governorate',value); else next.delete('governorate'); setParams(next) }
  useEffect(()=>{setSelected('');setLimit(24)},[governorate])
  const [selected,setSelected] = useState('')
  const [limit,setLimit] = useState(24)
  const records=resource.value?.records ?? []
  const governors=useMemo(()=>Array.from(new Map<string,string>(records.map(r=>[r.location.governorate.en,r.location.governorate.ar]))).sort((a,b)=>a[0].localeCompare(b[0])),[records])
  const filtered=records.filter(r=>(!governorate||r.location.governorate.en===governorate)&&
    (!query.trim()||[r.name.en,r.name.ar,r.location.city??'',r.location.governorate.en,r.location.governorate.ar].some(s=>s.toLowerCase().includes(query.trim().toLowerCase()))))
  const groups=groupNationalLandmarks(filtered)
  const selectedGroup=groups.find(g=>g.key===selected)
  return <div className="container page stack">
    <PageHeading title={mapOnly?['Palestine map','خريطة فلسطين']:['Explore Palestine','استكشف فلسطين']}
      description={['Explore Palestinian landmarks, history and culture by governorate.','استكشف معالم فلسطين وتاريخها وثقافتها حسب المحافظة.']}/>
    {resource.loading ? <LoadingState/> : resource.error ? <ErrorState message={resource.error} retry={resource.retry}/> : <>
      <div className="national-summary"><MapPin size={20}/><strong>{records.length} {t('landmarks','معلم')}</strong><span>{governors.length} {t('governorates','محافظة')}</span></div>
      {resource.value?.source==='snapshot' && <p className="notice">{t('Showing the bundled reference catalog. Live database unavailable.','عرض نسخة مرجعية محفوظة؛ قاعدة البيانات الحية غير متاحة حاليًا.')} <button className="text-link" onClick={resource.retry}>{t('Retry','إعادة المحاولة')}</button></p>}
      <label className="search"><Search size={18}/><input type="search" value={query} placeholder={t('Search landmarks or cities','ابحث عن معلم أو مدينة')} aria-label={t('Search landmarks','ابحث عن معالم')} onChange={e=>{setQuery(e.target.value);setSelected('');setLimit(24)}}/></label>
      <div className="filter-bar">
        <label><span className="sr-only">{t('Governorate','المحافظة')}</span><select value={governorate} onChange={e=>{setGovernorate(e.target.value);setSelected('');setLimit(24)}}>
          <option value="">{t('All governorates','جميع المحافظات')}</option>
          {governors.map(([en,ar])=><option key={en} value={en}>{t(en,ar)}</option>)}
        </select></label>
        <button className="button outline" onClick={()=>setView(view==='map'?'list':'map')}>{view==='map'?<List size={17}/>:<MapIcon size={17}/>} {view==='map'?t('List','القائمة'):t('Map','الخريطة')}</button>
      </div>
      <p className="meta">{filtered.length} {t('matching landmarks','معلم مطابق')}</p>
      {view==='map' && <>
        <MapView places={groups.map(g=>g.marker)} selected={selected} onSelect={p=>setSelected(p.id)} height={470}/>
        <div className="national-legend"><span><i className="national-dot site"/>{t('Site reference','مرجع المعلم')}</span><span><i className="national-dot area"/>{t('Area reference','مرجع المنطقة')}</span></div>
        <p className="notice">{t('Numbers group landmarks sharing the same reference point. Pins are approximate; national landmarks are not walking-route stops.','الأرقام تجمع المعالم التي تشترك بنقطة مرجعية. المواقع تقريبية ولا تدخل ضمن مسارات المشي.')} </p>
      </>}
      {!filtered.length ? <EmptyState title={['No matching landmarks','لا توجد معالم مطابقة']}/> :
        <div className="stack">{(selectedGroup&&view==='map'?selectedGroup.entries:filtered.slice(0,limit)).map(record=><LandmarkCard record={record} key={record.id}/>)}
          {view==='map'&&selectedGroup&&<button className="button outline" onClick={()=>setSelected('')}>{t('Show all matching landmarks','عرض كل المعالم المطابقة')}</button>}
          {(!selectedGroup||view==='list')&&filtered.length>limit&&<button className="button outline" onClick={()=>setLimit(n=>n+24)}>{t('Show more','عرض المزيد')}</button>}
        </div>}
      <Link className="button primary" to="/map?scope=jerusalem"><Compass size={18}/>{t('Jerusalem walking experience','تجربة المشي في القدس')}</Link>
      <p className="meta">{t('Locality data: GeoNames (CC BY 4.0); governorate reference points: Open Admin Data (CC BY 4.0). Per-landmark sources are listed above.','بيانات المناطق: GeoNames (CC BY 4.0)، ونقاط المحافظات: Open Admin Data (CC BY 4.0). المصادر مرفقة بكل معلم.')}</p>
    </>}
  </div>
}
