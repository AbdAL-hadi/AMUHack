import { lazy,Suspense,useState } from 'react'
import { Link } from 'react-router-dom'
import { Box,Map } from 'lucide-react'
import { photo } from '../lib/catalog'
import { useApp } from '../lib/state'
import { useLanguage } from '../lib/i18n'
import { EmptyState,ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'

const Scene = lazy(() => import('./ThreeScene'))
const model = import.meta.env.VITE_TOUR_MODEL_URL as string | undefined
export default function VirtualTour() {
  const { t } = useLanguage()
  const app = useApp()
  const landmarks = app.places.filter(place => ['dome','gate','church','aqsa'].includes(place.id))
  const [selected,setSelected] = useState('dome')
  const place = landmarks.find(item => item.id === selected)
  return <div className="container page stack">
    <PageHeading title={['Jerusalem 3D Tour','جولة القدس ثلاثية الأبعاد']} description={['Explore the Old City and get to know its landmarks.','استكشف البلدة القديمة وتعرّف إلى معالمها.']}
      action={<Link className="button outline" to="/map"><Map size={17}/>{t('Return to map','عد إلى الخريطة')}</Link>}/>
    {model ? <Suspense fallback={<LoadingState label={t('Loading 3D tools…','جارٍ تحميل أدوات العرض…')}/>}>
      <Scene model={model} places={landmarks} selected={selected} setSelected={setSelected}/>
    </Suspense> : <div className="tour-availability" style={{ backgroundImage:'url(' + photo('hero') + ')' }}>
      <div><Box size={31}/><h2>{t('3D model unavailable','النموذج ثلاثي الأبعاد غير متاح')}</h2><p>{t('Browse landmark photographs while the verified model is unavailable.','تصفّح صور المعالم حتى يتوفر نموذج موثّق.')}</p></div>
    </div>}
    {app.catalogLoading ? <LoadingState/> : app.catalogError ? <ErrorState message={app.catalogError} retry={app.reloadCatalog}/> : landmarks.length ?
      <div className="chips" aria-label={t('Tour landmarks','معالم الجولة')}>{landmarks.map(item => <button className={'chip ' + (selected === item.id ? 'selected':'')} aria-pressed={selected === item.id} key={item.id} onClick={() => setSelected(item.id)}>{t(item.name)}</button>)}</div> :
      <EmptyState title={['No tour landmarks are listed','لا توجد معالم مدرجة للجولة']}/>}
    {place && <div className="split-layout"><PlaceCard place={place}/><section className="panel stack"><h2>{t(place.name)}</h2><p>{t(place.intro)}</p>
      <Link className="text-link" to={'/places/' + place.id}>{t('Open landmark details','افتح تفاصيل المعلم')}</Link></section></div>}
  </div>
}
