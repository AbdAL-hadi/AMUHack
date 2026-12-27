import { useState } from 'react'
import { Link,NavLink,useSearchParams } from 'react-router-dom'
import { MapPin,Search,ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { liveDiscovery } from '../lib/http'
import { useLanguage } from '../lib/i18n'
import { useResource } from '../lib/state'
import type { Community,PublicGuide } from '../lib/types'
import { DemoTag,EmptyState,ErrorState,LoadingState,PageHeading } from '../components/ui'

const emptyGuides = async ():Promise<PublicGuide[]> => []

export default function CommunityDirectory({ guides = false }: { guides?:boolean }) {
  const { t } = useLanguage()
  const load = guides ? liveDiscovery ? api.publicGuides.list : emptyGuides : api.communities.list
  const data = useResource<(Community | PublicGuide)[]>(load)
  const [params] = useSearchParams()
  const [search,setSearch] = useState('')
  const selected = params.get('guide')
  const query = search.trim().toLowerCase()
  const records = (data.value ?? []).filter(record => !query || record.name.some(name => name.toLowerCase().includes(query)))
  const visible = selected ? [...records].sort((a,b) => Number(b.id === selected) - Number(a.id === selected)) : records
  return <div className="container page stack">
    <PageHeading title={guides ? ['Find a local guide','اعثر على مرشد محلي'] : ['Local communities','المجتمعات المحلية']}
      description={guides ? ['Browse public guide profiles and the communities they work with.','تصفّح ملفات المرشدين والمجتمعات التي يعملون معها.'] : ['Discover the communities behind local experiences.','تعرّف على المجتمعات التي تقدّم تجارب محلية.']}
      action={!liveDiscovery && !guides && <DemoTag/>}/>
    <nav className="chips" aria-label={t('Directory','الدليل')}>
      <NavLink className={({isActive}) => 'chip' + (isActive ? ' selected':'')} to="/communities">{t('Communities','المجتمعات')}</NavLink>
      <NavLink className={({isActive}) => 'chip' + (isActive ? ' selected':'')} to="/guides">{t('Guides','المرشدون')}</NavLink>
      <Link className="chip" to="/events">{t('Events','الفعاليات')}</Link>
    </nav>
    {guides && !liveDiscovery ? <EmptyState title={['The public guide directory is unavailable in demo mode','دليل المرشدين العام غير متاح في الوضع التجريبي']}/> :
      data.loading ? <LoadingState/> : data.error ? <ErrorState message={data.error} retry={data.retry}/> : <>
        <label className="search"><Search size={18}/><input type="search" value={search} onChange={event => setSearch(event.target.value)}
          placeholder={t('Search by name','ابحث بالاسم')} aria-label={t('Search by name','ابحث بالاسم')}/></label>
        {visible.length ? <div className="card-grid">{visible.map(record => <article key={record.id} className="photo-card">
          {record.photo && <div className="card-photo"><img src={record.photo} alt="" loading="lazy"/></div>}
          <div className="card-body stack">
            <h3>{t(record.name)}</h3>
            {'verified' in record && record.verified && <span className="mini-label"><ShieldCheck size={16}/>{t('Verified guide','مرشد موثّق')}</span>}
            {t(record.description) && <p>{t(record.description)}</p>}
            {'venue' in record && record.venue && <p><MapPin size={16}/> {record.venue}</p>}
            {'community' in record && record.community && <p>{t(record.community.name)}</p>}
            {'languages' in record && record.languages.length > 0 && <p>{t('Languages','اللغات')} · {record.languages.join(', ')}</p>}
            {'expertise' in record && record.expertise.length > 0 && <p>{t('Specialties','التخصصات')} · {record.expertise.join(', ')}</p>}
            {'guideId' in record && record.guideId && <Link className="text-link" to={'/guides?guide=' + encodeURIComponent(record.guideId)}>{t('View community guide','عرض مرشد المجتمع')}</Link>}
          </div>
        </article>)}</div> : <EmptyState title={guides ? ['No guides match','لا يوجد مرشدون مطابقون'] : ['No communities match','لا توجد مجتمعات مطابقة']}/>}
      </>}
  </div>
}
