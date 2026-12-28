import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Plus } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import { useApp } from '../lib/state'
import type { Local, Status } from '../lib/types'
import { DemoTag, EmptyState, ErrorState, JourneyCard, LoadingState, PageHeading } from '../components/ui'
import { demo } from '../lib/api'

const tabs: [Status | 'trips',Local][] = [
  ['planned',['Planned','مخططة']],['active',['Active','جارية']],['completed',['Completed','مكتملة']],['archived',['Archived','مؤرشفة']],['trips',['Saved trips','إقامات محفوظة']],
]

export default function Journeys() {
  const { t } = useLanguage()
  const app = useApp()
  const [tab,setTab] = useState<Status | 'trips'>(app.active ? 'active':'planned')
  const visible = app.journeys.filter(journey => journey.status === tab)
  return <div className="container page stack">
    <PageHeading title={['My journeys','رحلاتي']} description={['Your saved routes and trips. AI route planning is available in Jerusalem.','رحلاتك المحفوظة. يتوفر تخطيط المسارات الذكي حاليًا في القدس.']} action={demo && <DemoTag/>}/>
    <div className="actions"><Link to="/journeys/new" className="button primary"><Plus size={18}/>{t('New day journey','رحلة يومية جديدة')}</Link><Link to="/trips/new" className="button outline"><CalendarDays size={18}/>{t('Plan a stay','خطّط لإقامة')}</Link></div>
    <Link className="text-link" to="/explore">{t('Explore other Palestinian destinations','استكشف وجهات فلسطينية أخرى')}</Link>
    <div className="chips" aria-label={t('Journey status','حالة الرحلة')}>{tabs.map(([key,label]) => <button className={'chip ' + (key === tab ? 'selected':'')} aria-pressed={tab === key} key={key} onClick={() => setTab(key)}>{t(label)}</button>)}</div>
    {app.loading ? <LoadingState/> : app.error ? <ErrorState message={app.error} retry={app.retry}/> :
      tab === 'trips' ? app.trips.length ? <div className="card-grid">{app.trips.map(trip => <Link className="panel" key={trip.id} to={'/trips/' + trip.id}><CalendarDays/><h3>{trip.input.days} {t('days in Jerusalem','أيام في القدس')}</h3><p>{trip.input.arrival}</p></Link>)}</div> :
      <EmptyState title={['No saved trips yet','لا توجد إقامات محفوظة']}><Link className="text-link" to="/trips/new">{t('Plan your stay','خطّط لإقامتك')}</Link></EmptyState> :
      visible.length ? <div className="card-grid">{visible.map(journey => <JourneyCard key={journey.id} journey={journey}/>)}</div> :
      <EmptyState title={['No journeys in this view','لا توجد رحلات في هذا القسم']}><Link className="text-link" to="/journeys/new">{t('Create a day journey','أنشئ رحلة ليوم واحد')}</Link></EmptyState>}
  </div>
}
