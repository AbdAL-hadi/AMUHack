import { useState } from 'react'
import { Link,useParams } from 'react-router-dom'
import { CalendarDays,Clock3,MapPin,Users } from 'lucide-react'
import { api,demo } from '../lib/api'
import { dateOffset } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp,useResource } from '../lib/state'
import type { EventItem,Local } from '../lib/types'
import { DemoTag,EmptyState,ErrorState,LoadingState,PageHeading } from '../components/ui'
import MapView from '../components/MapView'

const eventCategories:Record<string,Local> = {
  craft:['Arts and crafts','فنون وحرف'],history:['Historical tours','جولات تاريخية'],food:['Food and markets','الطعام والأسواق'],
  religious:['Religious events','فعاليات دينية'],community:['Community activities','أنشطة مجتمعية'],
}

export default function Events() {
  const { t,lang } = useLanguage()
  const app = useApp()
  const data = useResource(api.events.list)
  const groups = useResource(api.communities.list)
  const saved = useResource(api.events.saved)
  const action = useAction()
  const { id } = useParams()
  const [date,setDate] = useState('')
  const [category,setCategory] = useState('')
  const [group,setGroup] = useState('')
  const format = (event:EventItem) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-PS':'en-GB',{ dateStyle:'full' }).format(new Date(event.date+'T12:00:00'))
  const item = data.value?.find(event => event.id === id)
  const place = app.places.find(place => place.id === item?.placeId)
  const community = groups.value?.find(group => group.id === item?.communityId)
  const attending = !!id && saved.value?.includes(id)
  if (data.loading || id && groups.loading) return <LoadingState/>
  if (id && !item) return <div className="container page"><ErrorState message={data.error || t('Event unavailable.','الفعالية غير متاحة.')} retry={data.retry}/></div>

  return <div className="container page stack">
    <PageHeading title={item?.title ?? ['Events and communities','الفعاليات والمجتمعات']} description={item?.description ?? ['Discover the people and traditions that shape life in Jerusalem.','اكتشف الناس والتقاليد التي تشكّل الحياة في القدس.']} action={demo && <DemoTag/>}/>
    {demo && <p className="notice">{t('These example listings illustrate event discovery. Saving an event stays in your browser.','هذه أمثلة تجريبية لاكتشاف الفعاليات. تُحفظ اختياراتك في متصفحك.')}</p>}
    {data.error && <ErrorState message={data.error} retry={data.retry}/>}
    {groups.error && <ErrorState message={groups.error} retry={groups.retry}/>}
    {action.error && <ErrorState message={action.error}/>}
    {item ? <div className="split-layout">
      <section className="panel stack"><div className="meta"><span><CalendarDays size={18}/>{format(item)}</span><span><Clock3 size={18}/>{item.time}</span></div>
        {place && <Link className="text-link" to={'/places/' + place.id}><MapPin size={18}/>{t(place.name)}</Link>}
        {community && <><h3><Users size={18}/> {t(community.name)}</h3><p>{t(community.description)}</p></>}
        <button className="button primary" disabled={action.busy || saved.loading} onClick={() => void action.run(() => api.events.rsvp(item.id,!attending),ids => saved.setValue(ids))}>
          {attending ? t('Remove from my events','أزل من فعالياتي') : demo ? t('Save demo event','احفظ الفعالية التجريبية') : t('Register interest','سجّل اهتمامك')}</button>
        <Link className="text-link" to="/events">{t('All events','جميع الفعاليات')}</Link>
      </section>{place && <MapView places={[place]} height={320}/>}</div> :
      <><div className="filter-bar"><label>{t('On or after','في تاريخ أو بعده')}<input type="date" value={date} onChange={event => setDate(event.target.value)}/></label>
        <label>{t('Category','الفئة')}<select value={category} onChange={event => setCategory(event.target.value)}><option value="">{t('All categories','جميع الفئات')}</option>
          {Object.entries(eventCategories).map(([key,label]) => <option key={key} value={key}>{t(label)}</option>)}</select></label>
        <label>{t('Community','المجتمع')}<select value={group} onChange={event => setGroup(event.target.value)}><option value="">{t('All communities','جميع المجتمعات')}</option>
          {groups.value?.map(community => <option key={community.id} value={community.id}>{t(community.name)}</option>)}</select></label></div>
      <EventCards items={(data.value ?? []).filter(event => event.date >= (date || dateOffset(0)) && (!category || category === event.category) && (!group || group === event.communityId))}/></>}
  </div>
}

export function EventCards({ items }: { items:EventItem[] }) {
  const { t } = useLanguage()
  const app = useApp()
  return items.length ? <div className="card-grid">{items.map(item => {
    const place = app.places.find(place => place.id === item.placeId)
    return <Link to={'/events/' + item.id} className="photo-card" key={item.id}>{place && <div className="card-photo"><img loading="lazy" alt="" src={place.photo}/></div>}
      <div className="card-body"><span className="mini-label"><CalendarDays size={15}/>{item.date} · {item.time}</span><h3>{t(item.title)}</h3><p>{t(item.description)}</p></div>
    </Link>
  })}</div> : <EmptyState title={['No upcoming events match','لا توجد فعاليات قادمة مطابقة']}/>
}
