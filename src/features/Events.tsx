import { useCallback,useState } from 'react'
import { Link,useParams } from 'react-router-dom'
import { CalendarDays,Clock3,MapPin,Users } from 'lucide-react'
import { api } from '../lib/api'
import { liveDiscovery } from '../lib/http'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp,useResource } from '../lib/state'
import type { EventItem,Local } from '../lib/types'
import { DemoTag,EmptyState,ErrorState,LoadingState,PageHeading } from '../components/ui'
import MapView from '../components/MapView'

const eventCategories:Record<string,Local> = {
  cultural:['Culture','ثقافة'], historical:['History','تاريخ'], food:['Food','طعام'], workshop:['Workshops','ورش عمل'],
  religious:['Religious events','فعاليات دينية'], festival:['Festivals','مهرجانات'], 'walking-tour':['Walking tours','جولات مشي'],
  other:['Other','أخرى'], craft:['Arts and crafts','فنون وحرف'], history:['History','تاريخ'], community:['Community activities','أنشطة مجتمعية'],
}

export default function Events() {
  const { t,lang } = useLanguage()
  const app = useApp()
  const { id } = useParams()
  const loadList = useCallback(() => id ? Promise.resolve([]) : api.events.list(),[id])
  const loadDetail = useCallback(() => id ? api.events.detail(id) : Promise.resolve(null),[id])
  const data = useResource(loadList)
  const detail = useResource(loadDetail)
  const groups = useResource(api.communities.list)
  const saved = useResource(api.events.saved)
  const action = useAction()
  const [date,setDate] = useState('')
  const [category,setCategory] = useState('')
  const [group,setGroup] = useState('')
  const item = detail.value
  const place = app.places.find(place => place.id === item?.placeId || place.backendId && place.backendId === item?.placeId)
  const community = groups.value?.find(group => group.id === item?.communityId)
  const attending = !!id && saved.value?.includes(id)

  if (id ? detail.loading : data.loading) return <LoadingState/>
  if (id && detail.error) return <div className="container page"><ErrorState message={detail.error} retry={detail.retry}/></div>
  if (id && !item) return <div className="container page"><EmptyState title={['Event unavailable','الفعالية غير متاحة']}><Link to="/events">{t('All events','جميع الفعاليات')}</Link></EmptyState></div>

  return <div className="container page stack">
    <PageHeading title={item?.title ?? ['Events and communities','الفعاليات والمجتمعات']} description={item?.description ?? ['Discover events and the people organizing them.','اكتشف الفعاليات والأشخاص الذين ينظّمونها.']} action={!liveDiscovery && <DemoTag/>}/>
    {!liveDiscovery && <p className="notice">{t('Demo listings. Saved events stay on this device.','فعاليات تجريبية. تُحفظ اختياراتك على هذا الجهاز.')}</p>}
    <div className="actions"><Link className="button outline" to="/communities">{t('Local communities','المجتمعات المحلية')}</Link><Link className="button outline" to="/guides">{t('Public guide directory','دليل المرشدين')}</Link></div>
    {groups.error && <ErrorState message={groups.error} retry={groups.retry}/>}
    {action.error && <ErrorState message={action.error}/>}
    {item ? <div className="split-layout">
      {item.photo && <img className="upload-preview" alt="" src={item.photo}/>}
      <section className="panel stack">
        <div className="meta">
          {item.date && <span><CalendarDays size={18}/>{new Intl.DateTimeFormat(lang === 'ar' ? 'ar-PS':'en-GB',{dateStyle:'full'}).format(new Date(item.date+'T12:00:00'))}</span>}
          {item.time && <span><Clock3 size={18}/>{item.time}</span>}
        </div>
        {(item.venue || item.address) && <p>{item.venue && <><MapPin size={17}/> {item.venue}</>}{item.address && <><br/>{item.address}</>}</p>}
        {item.organizer && <p>{t('Organizer','الجهة المنظمة')} · {item.organizer}</p>}
        {place && <Link className="text-link" to={'/places/' + place.id}><MapPin size={18}/>{t(place.name)}</Link>}
        {community && <><h3><Users size={18}/> {t(community.name)}</h3><p>{t(community.description)}</p></>}
        {item.ticket && <a href={item.ticket} target="_blank" rel="noreferrer" className="button outline">{t('Ticket information','معلومات التذاكر')}</a>}
        <button className="button primary" disabled={action.busy || saved.loading} onClick={() => void action.run(() => api.events.rsvp(item.id,!attending),saved.setValue)}>
          {attending ? t('Remove saved event','أزل الفعالية المحفوظة') : t('Save on this device','احفظ على هذا الجهاز')}</button>
        <Link className="text-link" to="/events">{t('All events','جميع الفعاليات')}</Link>
      </section>
      {item.point ? <MapView picked={item.point} height={320}/> : place?.point ? <MapView places={[place]} height={320}/> : null}
    </div> : data.error ? <ErrorState message={data.error} retry={data.retry}/> :
      <><div className="filter-bar">
        <label>{t('On or after','في تاريخ أو بعده')}<input type="date" value={date} onChange={event => setDate(event.target.value)}/></label>
        <label>{t('Category','الفئة')}<select value={category} onChange={event => setCategory(event.target.value)}><option value="">{t('All categories','جميع الفئات')}</option>
          {[...new Set(data.value?.map(event => event.category).filter(Boolean))].map(key => <option key={key} value={key}>{eventCategories[key] ? t(eventCategories[key]) : key}</option>)}</select></label>
        <label>{t('Community','المجتمع')}<select value={group} onChange={event => setGroup(event.target.value)}><option value="">{t('All communities','جميع المجتمعات')}</option>
          {groups.value?.map(community => <option key={community.id} value={community.id}>{t(community.name)}</option>)}</select></label>
      </div>
      <EventCards items={(data.value ?? []).filter(event => (!date || event.date >= date) && (!category || category === event.category) && (!group || group === event.communityId))}/></>}
  </div>
}

export function EventCards({ items }: { items:EventItem[] }) {
  const { t } = useLanguage()
  const app = useApp()
  return items.length ? <div className="card-grid">{items.map(item => {
    const place = app.places.find(place => place.id === item.placeId)
    const image = item.photo || place?.photo
    return <Link to={'/events/' + item.id} className="photo-card" key={item.id}>
      {image && <div className="card-photo"><img loading="lazy" alt="" src={image}/></div>}
      <div className="card-body">
        {(item.date || item.time) && <span className="mini-label"><CalendarDays size={15}/>{[item.date,item.time].filter(Boolean).join(' · ')}</span>}
        <h3>{t(item.title)}</h3>{item.venue && <p><MapPin size={15}/> {item.venue}</p>}{t(item.description) && <p>{t(item.description)}</p>}
      </div>
    </Link>
  })}</div> : <EmptyState title={['No events match','لا توجد فعاليات مطابقة']}/>
}
