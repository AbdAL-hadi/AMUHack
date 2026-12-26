import { useCallback,useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck,Plus,ShieldCheck } from 'lucide-react'
import { api,demo } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useApp,useAction,useResource } from '../lib/state'
import type { AdminRecord } from '../lib/types'
import { DemoTag,EmptyState,ErrorState,LoadingState,Modal } from '../components/ui'

const collections = [
  ['Tourists','السياح'],['Guides','المرشدون'],['Places','الأماكن'],['Landmarks','المعالم'],['Routes','المسارات'],
  ['Hotels & restaurants','الفنادق والمطاعم'],['Communities','المجتمعات'],['Events','الفعاليات'],['Media','الوسائط'],
  ['Reference prices','الأسعار المرجعية'],['Quality checks','فحوص الجودة'],
] as const
export default function Admin() {
  const { t } = useLanguage()
  const app = useApp()
  if (app.accountLoading) return <LoadingState/>
  if (app.profile?.role !== 'admin') return <div className="container page"><EmptyState title={['An administrator profile is required','يلزم حساب مسؤول']}><Link to="/profile">{t('Open profile','افتح الملف الشخصي')}</Link></EmptyState></div>
  return <Workspace/>
}
function Workspace() {
  const { t } = useLanguage()
  const app = useApp()
  const action = useAction()
  const [collection,setCollection] = useState<(typeof collections)[number][0]>('Places')
  const [editor,setEditor] = useState<AdminRecord>()
  const load = useCallback(() => api.admin.list(collection),[collection])
  const data = useResource(load)
  const records = data.value ?? []
  const save = (record:AdminRecord) => void action.run(() => api.admin.save(collection,record),() => { setEditor(undefined); data.retry() })
  const unknownCost = app.places.filter(place => place.cost === null)
  const unknownAccess = app.places.filter(place => place.access === 'unknown')
  const noHours = app.places.filter(place => !place.hours)
  return <div className="admin-shell">
    <header className="admin-header"><div className="container stack">
      <div className="row wrap"><h1><ShieldCheck size={22}/> {t('Administration','الإدارة')}</h1>{demo && <DemoTag/>}</div>
      <label>{t('Admin collection','قسم الإدارة')}
        <select value={collection} onChange={event => {
          const next = collections.find(([key]) => key === event.target.value)
          if (!next) return
          setCollection(next[0]); setEditor(undefined); action.setError('')
        }}>
          {collections.map(([key,label]) => <option value={key} key={key}>{t(key,label)}</option>)}
        </select>
      </label>
      <Link className="text-link" to="/profile">{t('Return to profile','العودة إلى الملف الشخصي')}</Link>
    </div></header>
    <section className="container page admin-main stack">
      <h2>{t(collection,collections.find(item => item[0] === collection)?.[1] ?? collection)}</h2>
      <div className="stats"><div><span>{t('Catalog places','أماكن الكتالوج')}</span><strong>{app.places.length}</strong></div><div><span>{t('Collection records','سجلات القسم')}</span><strong>{records.length}</strong></div><div><span>{t('Published records','سجلات منشورة')}</span><strong>{records.filter(record => record.state === 'published').length}</strong></div></div>
      {demo && <p className="notice">{t('Demo changes are stored on this device in the admin workspace.','تُحفظ تغييرات الإدارة التجريبية على هذا الجهاز.')}</p>}
      {collection === 'Quality checks' ? <div className="panel stack"><h2><ClipboardCheck size={22}/> {t('Catalog checks','فحوص الكتالوج')}</h2>
        <p>{t('Unknown prices','أسعار غير معروفة')} ({unknownCost.length}) · {unknownCost.map(place => t(place.name)).join(', ')}</p>
        <p>{t('Unverified accessibility','وصول غير مؤكّد')} ({unknownAccess.length}) · {unknownAccess.map(place => t(place.name)).join(', ')}</p>
        <p>{t('Missing opening hours','ساعات عمل مفقودة')} ({noHours.length}) · {noHours.map(place => t(place.name)).join(', ')}</p></div> :
      <>
        <button className="button primary" onClick={() => { action.setError(''); setEditor({ id:crypto.randomUUID(),title:'',notes:'',state:'draft' }) }}><Plus size={18}/>{t('New record','سجل جديد')}</button>
        {data.loading ? <LoadingState/> : data.error ? <ErrorState message={data.error} retry={data.retry}/> : records.length ? <div className="admin-table panel">
          {records.map(record => <div className="admin-row" key={record.id}><div><strong>{record.title}</strong><p>{record.state === 'draft' ? t('Draft','مسودة') : record.state === 'published' ? t('Published','منشور') : t('Archived','مؤرشف')}</p></div>
            <div className="actions"><button className="button outline" onClick={() => { action.setError(''); setEditor(record) }}>{t('Edit','تعديل')}</button>
              {record.state !== 'published' && <button className="button outline" disabled={action.busy} onClick={() => save({ ...record,state:'published' })}>{t('Publish','انشر')}</button>}
              {record.state !== 'archived' && <button className="button outline" disabled={action.busy} onClick={() => save({ ...record,state:'archived' })}>{t('Archive','أرشفة')}</button>}</div>
          </div>)}
        </div> : <EmptyState title={['No records in this collection','لا توجد سجلات في هذا القسم']}/>}
      </>}
      {action.error && !editor && <ErrorState message={action.error}/>}
    </section>
    {editor && <Modal title={t('Edit record','عدّل السجل')} onClose={() => setEditor(undefined)}><form className="stack" onSubmit={event => { event.preventDefault(); save(editor) }}>
      <label>{t('Title or display name','العنوان أو اسم العرض')}<input required value={editor.title} onChange={event => setEditor({ ...editor,title:event.target.value })}/></label>
      <label>{t('Details','التفاصيل')}<textarea value={editor.notes} onChange={event => setEditor({ ...editor,notes:event.target.value })}/></label>
      <label>{t('Status','الحالة')}<select value={editor.state} onChange={event => setEditor({ ...editor,state:event.target.value as AdminRecord['state'] })}>
        <option value="draft">{t('Draft','مسودة')}</option><option value="published">{t('Published','منشور')}</option><option value="archived">{t('Archived','مؤرشف')}</option></select></label>
      {action.error && <ErrorState message={action.error}/>}<button className="button primary" disabled={action.busy || !editor.title.trim()}>{t('Save','احفظ')}</button>
    </form></Modal>}
  </div>
}
