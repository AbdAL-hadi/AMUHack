import { useCallback,useState } from 'react'
import { Link,useSearchParams } from 'react-router-dom'
import { Camera,ImagePlus,MapPin,Trash2 } from 'lucide-react'
import { api,demo } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp,useResource } from '../lib/state'
import type { Post } from '../lib/types'
import { BottomSheet,DemoTag,EmptyState,ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'
import { PlaceOptions } from './JourneyBuilder'

function imageData(file:File):Promise<string> {
  return new Promise((resolve,reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement('canvas')
      const scale = Math.min(1,1000 / Math.max(image.naturalWidth,image.naturalHeight))
      canvas.width = Math.round(image.naturalWidth*scale); canvas.height = Math.round(image.naturalHeight*scale)
      const context = canvas.getContext('2d')
      if (!context) { reject(new Error('Image preview is unavailable.')); return }
      context.fillStyle = '#fff'; context.fillRect(0,0,canvas.width,canvas.height)
      context.drawImage(image,0,0,canvas.width,canvas.height)
      resolve(canvas.toDataURL('image/jpeg',0.8))
    }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image format could not be opened.')) }
    image.src = url
  })
}

export default function CommunityFeed() {
  const { t,lang } = useLanguage()
  const app = useApp()
  const [query,setQuery] = useSearchParams()
  const compose = query.get('compose') === '1'
  const [tab,setTab] = useState(query.get('mine') ? 'mine':'feed')
  const [more,setMore] = useState<Post[]>([])
  const [nextPage,setNextPage] = useState<number | null>()
  const [remove,setRemove] = useState<Post>()
  const action = useAction()
  const profileId = app.profile?.id
  const load = useCallback(() => tab === 'explore' || tab === 'mine' && !profileId ? Promise.resolve({ posts:[],next:null }) : api.feed.list(0,tab === 'mine' ? profileId : undefined),[tab,profileId])
  const feed = useResource(load)
  const next = nextPage === undefined ? feed.value?.next : nextPage
  const posts = [...(feed.value?.posts ?? []),...more]
  function refresh() { setMore([]); setNextPage(undefined); feed.retry() }
  function closeCompose() { const params = new URLSearchParams(query); params.delete('compose'); setQuery(params) }
  return <div className="container page stack">
    <PageHeading title={['Community feed','مشاركات المجتمع']} description={['See Jerusalem through the eyes of other travelers.','شاهد القدس بعيون مسافرين آخرين.']} action={demo && <DemoTag/>}/>
    <div className="row wrap"><div className="chips">{([['feed','Feed','المشاركات'],['explore','Explore','استكشف'],['mine','My posts','منشوراتي']] as const).map(([key,en,ar]) =>
      <button className={'chip ' + (tab === key ? 'selected':'')} key={key} aria-pressed={tab === key} onClick={() => { setTab(key); setMore([]); setNextPage(undefined) }}>{t(en,ar)}</button>)}</div>
      <button className="button primary" onClick={() => { const params = new URLSearchParams(query); params.set('compose','1'); setQuery(params) }}><ImagePlus size={18}/>{t('Share a photo','شارك صورة')}</button></div>
    {tab === 'explore' ? app.catalogLoading ? <LoadingState/> : app.catalogError ? <ErrorState message={app.catalogError} retry={app.reloadCatalog}/> :
      app.places.length ? <div className="card-grid">{app.places.slice(0,6).map(place => <PlaceCard place={place} key={place.id}/>)}</div> :
      <EmptyState title={['No places are available','لا توجد أماكن متاحة']}/> :
      feed.loading ? <LoadingState/> : feed.error ? <ErrorState message={feed.error} retry={refresh}/> :
      !posts.length ? <EmptyState title={['No photos here yet','لا توجد صور بعد']}>{tab === 'mine' && !profileId && <Link to="/profile">{t('Sign in to see your posts','سجّل الدخول لعرض منشوراتك')}</Link>}</EmptyState> :
      <div className="card-grid feed-grid">{posts.map(post => {
        const place = app.places.find(item => item.id === post.placeId)
        const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-PS':'en-GB',{ dateStyle:'medium' }).format(new Date(post.date))
        return <article className="photo-card" key={post.id}><div className="card-photo"><img src={post.image} alt={post.caption} loading="lazy"/></div>
          <div className="card-body"><div className="row"><strong>{post.author}</strong><small>{date}</small></div><p>{post.caption}</p>
          {place && <Link className="text-link" to={'/places/' + place.id}><MapPin size={15}/>{t(place.name)}</Link>}
          {post.journeyId && <Link className="text-link" to={'/journeys/' + post.journeyId}>{t('Linked journey','الرحلة المرتبطة')}</Link>}
          {post.owner === profileId && <button className="icon-button" aria-label={t('Delete post','احذف المنشور')} onClick={() => setRemove(post)}><Trash2 size={17}/></button>}</div>
        </article>
      })}</div>}
    {tab !== 'explore' && !feed.loading && next != null && <button className="button outline" disabled={action.busy} onClick={() => void action.run(
      () => api.feed.list(next,tab === 'mine' ? profileId : undefined),result => { setMore(current => [...current,...result.posts]); setNextPage(result.next) })}>{action.busy ? t('Loading…','جارٍ التحميل…') : t('Load more','اعرض المزيد')}</button>}
    {action.error && <ErrorState message={action.error}/>}
    {compose && <BottomSheet title={t('Share a photo','شارك صورة')} onClose={closeCompose}>
      {app.profile ? <Composer placeId={query.get('place') ?? ''} journeyId={query.get('journey') ?? ''} done={() => { closeCompose(); refresh() }}/> :
        <div className="stack"><p>{t('Sign in before publishing a photo.','سجّل الدخول قبل نشر صورة.')}</p><Link className="button primary" to={'/profile?return=' + encodeURIComponent('/feed?' + query.toString())}>{t('Sign in','سجّل الدخول')}</Link></div>}
    </BottomSheet>}
    {remove && <BottomSheet title={t('Delete this post?','حذف هذا المنشور؟')} onClose={() => setRemove(undefined)}><button className="button danger" disabled={action.busy} onClick={() => void action.run(() => api.feed.remove(remove.id),() => { setRemove(undefined); refresh() })}>{t('Delete post','احذف المنشور')}</button></BottomSheet>}
  </div>
}

function Composer({ placeId,journeyId,done }: { placeId:string; journeyId:string; done:()=>void }) {
  const { t } = useLanguage()
  const app = useApp()
  const action = useAction()
  const [image,setImage] = useState('')
  const [caption,setCaption] = useState('')
  const [place,setPlace] = useState(placeId)
  const [journey,setJourney] = useState(journeyId)
  return <form className="stack" onSubmit={event => {
    event.preventDefault()
    if (!app.profile || !image) return
    void action.run(() => api.feed.publish({ id:crypto.randomUUID(),author:app.profile!.name,owner:app.profile!.id,
      caption,image,date:new Date().toISOString(),placeId:place || undefined,journeyId:journey || undefined }),() => { app.notify(t('Photo published','نُشرت الصورة')); done() })
  }}>
    {image && <img className="upload-preview" src={image} alt={t('Photo preview','معاينة الصورة')}/>}
    <label className="button outline file-button"><Camera size={17}/>{image ? t('Replace photo','استبدل الصورة') : t('Choose photo','اختر صورة')}
      <input type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; if (!file) return
        if (!file.type.startsWith('image/') || file.size > 20*1024*1024) { action.setError(t('Choose an image under 20 MB.','اختر صورة أقل من 20 ميغابايت.')); return }
        void action.run(() => imageData(file),setImage)
      }}/></label>
    <label>{t('Caption','التعليق')}<textarea required maxLength={360} value={caption} onChange={event => setCaption(event.target.value)}/></label>
    <label>{t('Link a place','اربط مكاناً')}<select value={place} onChange={event => setPlace(event.target.value)}><option value="">{t('None','لا يوجد')}</option><PlaceOptions places={app.places}/></select></label>
    <label>{t('Link a journey','اربط رحلة')}<select value={journey} onChange={event => setJourney(event.target.value)}><option value="">{t('None','لا يوجد')}</option>
      {app.journeys.map(item => <option value={item.id} key={item.id}>{t(item.title)}</option>)}</select></label>
    {action.error && <ErrorState message={action.error}/>}
    <button className="button primary" disabled={action.busy || !image || !caption.trim()}>{t('Publish photo','انشر الصورة')}</button>
  </form>
}
