import { useState } from 'react'
import { Link,useParams } from 'react-router-dom'
import { ArrowLeft,Headphones,Play,Search } from 'lucide-react'
import { api } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useApp,useResource } from '../lib/state'
import type { Local,Story } from '../lib/types'
import { AudioPlayer,EmptyState,ErrorState,LoadingState,PageHeading } from '../components/ui'

const kinds:Record<Story['kind'],Local> = {
  video:['Cultural video','فيديو ثقافي'],documentary:['Historical documentary','وثائقي تاريخي'],short:['Short clip','مقطع قصير'],audio:['Audio narrative','سرد صوتي'],
}
export default function Stories() {
  const { t,lang } = useLanguage()
  const app = useApp()
  const data = useResource(api.stories.list)
  const { id } = useParams()
  const [search,setSearch] = useState('')
  const [kind,setKind] = useState('')
  const story = data.value?.find(item => item.id === id)
  const place = app.places.find(item => item.id === story?.placeId)
  if (data.loading) return <LoadingState/>
  if (data.error || id && !story) return <div className="container page"><ErrorState message={data.error || t('Story unavailable.','الحكاية غير متاحة.')} retry={data.retry}/></div>
  const visible = (data.value ?? []).filter(item => (!kind || item.kind === kind) && item.title.some(title => title.toLowerCase().includes(search.trim().toLowerCase())))
  return <div className="container page stack">
    {story && <Link className="back-link" to="/stories"><ArrowLeft className="directional" size={17}/>{t('Jerusalem Stories','حكايات القدس')}</Link>}
    <PageHeading title={story?.title ?? ['Jerusalem Stories','حكايات القدس']} description={story?.description ?? ['Watch and listen to stories from the Old City.','شاهد واستمع إلى حكايات البلدة القديمة.']}/>
    {story ? <article className="panel stack media-panel">
      {story.kind === 'audio' ? <AudioPlayer media={story.media} text={t(story.description) + (place ? ' ' + t(place.significance) : '')}/> :
        story.media ? <><video controls preload="metadata" poster={place?.photo} src={story.media} playsInline aria-label={t(story.title)}/>
        <p>{t('Silent photo film','فيلم صور صامت')} · <Link className="text-link" to="/credits">{t('Photo credits','حقوق الصور')}</Link></p></> :
        <EmptyState title={['Video unavailable','الفيديو غير متاح']}/>}
      {story.external && <a href={story.external} target="_blank" rel="noreferrer" className="text-link">{t('View source media','عرض المصدر')}</a>}
      {place && <div><h3>{t('Related landmark','المعلم المرتبط')}</h3><Link className="text-link" to={'/places/' + place.id}>{t(place.name)}</Link></div>}
    </article> : <>
      <div className="filter-bar"><label className="search"><Search size={18}/><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('Search stories','ابحث في الحكايات')} aria-label={t('Search stories','ابحث في الحكايات')}/></label>
        <label><span className="sr-only">{t('Media type','نوع الوسائط')}</span><select value={kind} onChange={event => setKind(event.target.value)}><option value="">{t('All media','جميع الوسائط')}</option>
          {Object.entries(kinds).map(([key,label]) => <option key={key} value={key}>{label[lang === 'ar' ? 1:0]}</option>)}</select></label></div>
      {visible.length ? <div className="card-grid">{visible.map(item => <Link className="photo-card" key={item.id} to={'/stories/' + item.id}>
        <div className="card-photo"><img loading="lazy" alt="" src={app.places.find(place => place.id === item.placeId)?.photo ?? '/photos/outlook.jpg'}/>
        <span className="photo-label">{item.kind === 'audio' ? <Headphones size={15}/> : <Play size={15}/>} {t(kinds[item.kind])}</span></div><div className="card-body"><h3>{t(item.title)}</h3><p>{t(item.description)}</p></div>
      </Link>)}</div> : <EmptyState title={['No stories match','لا توجد حكايات مطابقة']}/>}
    </>}
  </div>
}
