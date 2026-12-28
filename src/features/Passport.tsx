import { Link } from 'react-router-dom'
import { Footprints,Landmark,Medal,Stamp,Store } from 'lucide-react'
import { api,demo } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useApp,useResource } from '../lib/state'
import { DemoTag,EmptyState,ErrorState,LoadingState,PageHeading } from '../components/ui'
import { photo } from '../lib/catalog'

export default function Passport() {
  const { t } = useLanguage()
  const app = useApp()
  const data = useResource(api.passport.list)
  const passport = data.value
  const published = new Map(app.places.map(place => [place.id,place]))
  const snapshots = new Map(app.journeys.flatMap(journey => journey.plan.stops).map(place => [place.id,place]))
  const visited = (passport?.places ?? []).flatMap(id => published.get(id) ?? snapshots.get(id) ?? [])
  const cultural = visited.filter(place => place.categories.some(theme => ['history','islamic','christian','culture'].includes(theme))).length
  const markets = visited.filter(place => place.categories.includes('markets')).length
  const localStops = visited.filter(place => place.categories.includes('markets') || place.categories.includes('food')).length
  const challenges = [
    { title:t('Heritage explorer','مستكشف التراث'), detail:t('Visit three heritage sites','زر ثلاثة مواقع تراثية'), progress:cultural,goal:3,icon:Landmark },
    { title:t('On foot','على الأقدام'), detail:t('Complete 2 km of estimated walking','أكمل كيلومترين من المشي التقديري'), progress:passport?.walking ?? 0,goal:2,icon:Footprints },
    { title:t('Market explorer','مستكشف الأسواق'), detail:t('Visit an Old City market','زر سوقاً في البلدة القديمة'), progress:markets,goal:1,icon:Store },
  ]
  return <div className="container page stack">
    <PageHeading title={['PalestinePath Passport','جواز فلسطين باث']} description={['Collect stamps from your completed journeys. Stamps currently cover the Jerusalem experience.','اجمع أختام رحلاتك المكتملة. تتوفر الأختام حاليًا ضمن تجربة القدس.']} action={demo && <DemoTag/>}/>
    {data.loading ? <LoadingState/> : data.error ? <ErrorState message={data.error} retry={data.retry}/> : <>
      <section className="passport-cover" style={{ backgroundImage:'url(' + photo('outlook') + ')' }}>
        <Stamp size={38}/><h2>{t('Your Jerusalem journey','رحلتك في القدس')}</h2>
        <div className="actions"><span>{visited.length} {t('destination stamps','أختام للوجهات')}</span><span>{passport?.journeys.length ?? 0} {t('journey badges','شارات للرحلات')}</span></div>
      </section>
      <section className="stack"><h2>{t('Collected stamps','الأختام المكتسبة')}</h2>
        {visited.length ? <div className="theme-grid">{visited.map(place => published.has(place.id) ?
          <Link className="stamp-card" to={'/places/' + place.id} key={place.id}><Stamp size={30}/><strong>{t(place.name)}</strong></Link> :
          <div className="stamp-card" key={place.id}><Stamp size={30}/><strong>{t(place.name)}</strong></div>)}</div> :
        <EmptyState title={['Your first stamp awaits','ختمك الأول بانتظارك']}><Link className="button outline" to="/journeys">{t('Open my journeys','افتح رحلاتي')}</Link></EmptyState>}
        {!!passport?.journeys.length && <div className="theme-grid">{passport.journeys.map(id => {
          const journey = app.journeys.find(item => item.id === id)
          return <Link to={'/journeys/' + id} className="stamp-card" key={id}><Medal size={28}/>{journey ? t(journey.title) : t('Journey completed','رحلة مكتملة')}</Link>
        })}</div>}
      </section>
      <section className="stack"><h2>{t('Challenges','التحديات')}</h2><div className="card-grid">{challenges.map(item => <div className="panel stack" key={item.title}><item.icon size={24}/><h3>{item.title}</h3><p>{item.detail}</p>
        <progress max={item.goal} value={item.progress} aria-label={item.title}/><span>{Math.min(item.progress,item.goal)} / {item.goal}</span></div>)}</div></section>
      <section className="panel stack"><h2>{t('Local community impact','الأثر على المجتمع المحلي')}</h2><p>{localStops} {t('market or food stops visited. Spending and economic impact are unmeasured.','محطات في الأسواق أو المطاعم تمت زيارتها. لم يُقَس الإنفاق أو الأثر الاقتصادي.')}</p></section>
    </>}
  </div>
}
