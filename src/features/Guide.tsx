import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown,ArrowUp,Eye,Plus,Trash2,Users } from 'lucide-react'
import { api,demo } from '../lib/api'
import { center } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import { useAction,useApp,useResource } from '../lib/state'
import type { TourDraft } from '../lib/types'
import { DemoTag,EmptyState,ErrorState,LoadingState,PageHeading,Modal } from '../components/ui'
import MapView from '../components/MapView'
import { PlaceOptions } from './JourneyBuilder'

export default function Guide() {
  const { t } = useLanguage()
  const { profile,accountLoading } = useApp()
  if (accountLoading) return <LoadingState/>
  if (profile?.role !== 'guide') return <div className="container page"><PageHeading title={['Guide dashboard','لوحة المرشد']}/><EmptyState title={['A guide profile is required','يلزم حساب مرشد']}><Link to="/profile">{t('Open profile','افتح الملف الشخصي')}</Link></EmptyState></div>
  if (!profile.verifiedGuide) return <div className="container page"><EmptyState title={['Guide verification is required','يلزم توثيق حساب المرشد']}><Link to="/profile">{t('Open profile','افتح الملف الشخصي')}</Link></EmptyState></div>
  return <GuideWorkspace key={profile.id} name={profile.name}/>
}

function GuideWorkspace({ name }: { name:string }) {
  const { t } = useLanguage()
  const app = useApp()
  const data = useResource(api.guides.list)
  const action = useAction()
  const [draft,setDraft] = useState<TourDraft>()
  const [placeId,setPlaceId] = useState('')
  const [preview,setPreview] = useState(false)
  const [remove,setRemove] = useState<TourDraft>()
  const tours = data.value ?? []
  const stops = draft?.stops.flatMap(id => app.walkingPlaces.find(place => place.id === id) ?? []) ?? []
  function save(tour:TourDraft) {
    void action.run(() => api.guides.save(tour),() => { data.retry(); setDraft(undefined); app.notify(t('Tour saved','حُفظت الجولة')) })
  }
  function reorder(index:number,direction:number) {
    if (!draft) return
    const array = draft.stops.slice()
    const swap = array[index+direction]
    if (swap === undefined) return
    array[index+direction] = array[index]; array[index] = swap
    setDraft({ ...draft,stops:array })
  }
  return <div className="container page stack">
    <PageHeading title={['Guide dashboard','لوحة المرشد']} description={[name,name]} action={demo && <DemoTag/>}/>
    <div className="stats"><div><span>{t('Published routes','مسارات منشورة')}</span><strong>{tours.filter(tour => tour.status === 'published').length}</strong></div>
      <div><span>{t('Draft routes','مسودات')}</span><strong>{tours.filter(tour => tour.status === 'draft').length}</strong></div>
      <div><span>{t('Scheduled sessions','جلسات مجدولة')}</span><strong>{tours.filter(tour => tour.session).length}</strong></div></div>
    {!draft && <button className="button primary" onClick={() => setDraft({ id:crypto.randomUUID(),title:'',notes:'',meeting:center,stops:[],duration:90,capacity:8,status:'draft' })}><Plus size={18}/>{t('Create a guided tour','أنشئ جولة إرشادية')}</button>}
    {action.error && <ErrorState message={action.error}/>}
    {draft ? <form id="guide-editor" className="panel stack" onSubmit={event => { event.preventDefault(); save(draft) }}>
      <h2>{t('Tour details','تفاصيل الجولة')}</h2>
      <label>{t('Tour title','عنوان الجولة')}<input required value={draft.title} onChange={event => setDraft({ ...draft,title:event.target.value })}/></label>
      <label>{t('Instructions and notes','الإرشادات والملاحظات')}<textarea value={draft.notes} onChange={event => setDraft({ ...draft,notes:event.target.value })}/></label>
      <div className="form-grid"><label>{t('Duration in minutes','المدة بالدقائق')}<input type="number" min="15" max="720" required value={draft.duration} onChange={event => setDraft({ ...draft,duration:Number(event.target.value) })}/></label>
      <label>{t('Participant capacity','الحد الأقصى للمشاركين')}<input type="number" min="1" max="100" required value={draft.capacity} onChange={event => setDraft({ ...draft,capacity:Number(event.target.value) })}/></label></div>
      <label>{t('Guided session','موعد الجلسة الإرشادية')}<input type="datetime-local" value={draft.session ?? ''} onChange={event => setDraft({ ...draft,session:event.target.value || undefined })}/></label>
      <h3>{t('Meeting point','نقطة اللقاء')}</h3>
      <MapView places={stops} picked={draft.meeting} numbered onPick={meeting => setDraft({ ...draft,meeting })} height={285}/>
      <div className="form-grid">{([0,1] as const).map(index => <label key={index}>{index ? t('Longitude','خط الطول') : t('Latitude','خط العرض')}
        <input type="number" required step="any" min={index ? -180:-90} max={index ? 180:90} value={draft.meeting[index]} onChange={event => {
          const point = [...draft.meeting] as TourDraft['meeting']; point[index] = Number(event.target.value); setDraft({ ...draft,meeting:point })
        }}/></label>)}</div>
      <h3>{t('Route stops','محطات المسار')}</h3>
      <ol className="stop-list">{stops.map((place,index) => <li className="row wrap" key={place.id}><strong>{t(place.name)}</strong><div className="actions">
        <button className="icon-button" type="button" disabled={!index} aria-label={t('Move stop up','انقل المحطة للأعلى')} onClick={() => reorder(index,-1)}><ArrowUp size={17}/></button>
        <button className="icon-button" type="button" disabled={index === stops.length-1} aria-label={t('Move stop down','انقل المحطة للأسفل')} onClick={() => reorder(index,1)}><ArrowDown size={17}/></button>
        <button className="icon-button" type="button" aria-label={t('Remove stop','أزل المحطة')} onClick={() => setDraft({ ...draft,stops:draft.stops.filter(id => id !== place.id) })}><Trash2 size={17}/></button>
      </div></li>)}</ol>
      <div className="actions"><label><span className="sr-only">{t('Choose a stop','اختر محطة')}</span><select value={placeId} onChange={event => setPlaceId(event.target.value)}><option value="">{t('Choose a stop','اختر محطة')}</option><PlaceOptions places={app.walkingPlaces.filter(place => !draft.stops.includes(place.id))}/></select></label>
        <button type="button" className="button outline" disabled={!placeId} onClick={() => { setDraft({ ...draft,stops:[...draft.stops,placeId] }); setPlaceId('') }}><Plus size={17}/>{t('Add stop','أضف محطة')}</button></div>
      <div className="actions">
        <button type="submit" className="button primary" disabled={action.busy}>{t('Save route','احفظ المسار')}</button>
        <button type="button" className="button outline" disabled={!stops.length} onClick={() => setPreview(true)}><Eye size={17}/>{t('Preview','معاينة')}</button>
        <button type="button" className="button outline" disabled={action.busy || !draft.title.trim() || !stops.length} onClick={() => {
          if ((document.getElementById('guide-editor') as HTMLFormElement)?.reportValidity()) save({ ...draft,status:'published' })
        }}>{t('Publish','انشر')}</button><button type="button" className="button outline" onClick={() => setDraft(undefined)}>{t('Cancel','إلغاء')}</button>
      </div>
    </form> : data.loading ? <LoadingState/> : data.error ? <ErrorState message={data.error} retry={data.retry}/> : tours.length ? <div className="card-grid">
      {tours.map(tour => <article className="panel stack" key={tour.id}>
        <h3>{tour.title}</h3><p>{tour.status === 'draft' ? t('Draft','مسودة') : tour.status === 'published' ? t('Published','منشورة') : t('Archived','مؤرشفة')}</p>
        <p className="location"><Users size={17}/>{tour.capacity} · {tour.duration} {t('min','دقيقة')} · {tour.stops.length} {t('stops','محطات')}</p>
        {tour.session && <p>{tour.session.replace('T',' ')}</p>}
        <div className="actions"><button className="button outline" onClick={() => { setPlaceId(''); setDraft(tour) }}>{t('Edit','تعديل')}</button>
          {tour.status !== 'archived' && <button className="button outline" disabled={action.busy} onClick={() => save({ ...tour,status:'archived' })}>{t('Archive','أرشفة')}</button>}
          {tour.status === 'draft' && <button className="icon-button" aria-label={t('Delete draft','احذف المسودة')} onClick={() => setRemove(tour)}><Trash2 size={17}/></button>}</div>
      </article>)}</div> : <EmptyState title={['No guided tours yet','لا توجد جولات إرشادية بعد']}/>}
    {preview && draft && <Modal title={draft.title || t('Tour preview','معاينة الجولة')} onClose={() => setPreview(false)}>
      <div className="stack"><MapView places={stops} route={[draft.meeting,...stops.map(place => place.point)]} picked={draft.meeting} numbered illustrative height={330}/>
      <p>{draft.notes}</p><ol>{stops.map(place => <li key={place.id}>{t(place.name)}</li>)}</ol></div></Modal>}
    {remove && <Modal title={t('Delete this draft?','حذف هذه المسودة؟')} onClose={() => setRemove(undefined)}><button className="button danger" disabled={action.busy} onClick={() => void action.run(() => api.guides.remove(remove.id),() => { setRemove(undefined); data.retry() })}>{t('Delete draft','احذف المسودة')}</button></Modal>}
  </div>
}
