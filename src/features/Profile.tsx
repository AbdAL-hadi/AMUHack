import { useCallback,useState } from 'react'
import { Link,useNavigate,useSearchParams } from 'react-router-dom'
import { Bookmark,Camera,Globe2,LogOut,Route,ShieldCheck,Stamp,UserRound,Users } from 'lucide-react'
import { ApiError } from '../lib/http'
import { api } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useApp,useAction,useResource } from '../lib/state'
import type { Lang } from '../lib/types'
import { ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'

export default function ProfilePage() {
  const { profile,accountLoading } = useApp()
  if (accountLoading) return <LoadingState/>
  return <AccountForm key={profile?.id ?? 'guest'}/>
}

function AccountForm() {
  const { t,setLang } = useLanguage()
  const app = useApp()
  const navigate = useNavigate()
  const [query] = useSearchParams()
  const requested = query.get('return') ?? ''
  const returnPath = requested.startsWith('/feed?') ? requested : undefined
  const action = useAction()
  const [register,setRegister] = useState(false)
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [name,setName] = useState('')
  const [editName,setEditName] = useState<string>()
  const [language,setLanguage] = useState<Lang>()
  const profile = app.profile
  const id = profile?.id
  const summary = useResource(useCallback(async () => id ? api.auth.profile() : undefined,[id]))
  const stats = summary.value?.id === id ? summary.value : undefined
  function submit(request:() => Promise<void>, success:() => void) {
    void action.run(async () => {
      try { await request() }
      catch (error) {
        const status = error instanceof ApiError ? error.status : 0
        if (status === 401) throw new Error(t('Incorrect email or password.','البريد الإلكتروني أو كلمة المرور غير صحيحة.'))
        if (status === 409) throw new Error(t('This email is already registered.','هذا البريد الإلكتروني مسجّل مسبقاً.'))
        if (status === 400 && profile) throw new Error(t('Use 2–80 characters for your display name.','أدخل اسم عرض من حرفين إلى ٨٠ حرفاً.'))
        if (status === 400) throw new Error(t('Check your name (2–80 characters), email and password (8–128 characters).','تحقق من الاسم (٢–٨٠ حرفاً) والبريد وكلمة المرور (٨–١٢٨ حرفاً).'))
        throw new Error(t('Account service unavailable. Try again.','خدمة الحسابات غير متاحة. حاول مجدداً.'))
      }
    },success)
  }
  return <div className="container page stack">
    <PageHeading title={['Your profile','ملفك الشخصي']} description={['Manage your journeys, saved places and preferences.','أدر رحلاتك وأماكنك المحفوظة وتفضيلاتك.']}/>
    {app.accountError === 'offline' && <ErrorState message={t('Could not check your session.','تعذّر التحقق من الجلسة.')} retry={api.auth.restore}/>}
    {app.accountError === 'expired' && <ErrorState message={t('Session expired. Sign in again.','انتهت الجلسة. سجّل الدخول مجدداً.')}/>}
    {action.error && <ErrorState message={action.error}/>}
    {profile ? <>
      <section className="panel stack">
        <div className="row wrap"><div className="actions"><span className="tool-icon sage"><UserRound size={24}/></span><div><h2>{profile.name}</h2><p>{profile.email} · {profile.role === 'admin' ? t('Administrator','مسؤول') : profile.role === 'guide' ? t('Tour guide','مرشد سياحي') : t('Traveler','مسافر')}</p></div></div>
          <button className="button outline" disabled={action.busy} onClick={() => submit(api.auth.logout,() => setPassword(''))}><LogOut size={17}/>{t('Log out','سجّل الخروج')}</button></div>
        <form className="stack" onSubmit={event => {
          event.preventDefault()
          const preferred = language ?? profile.language
          submit(() => api.auth.update(editName ?? profile.name,preferred),() => {
            setEditName(undefined); setLanguage(undefined); setLang(preferred); app.notify(t('Profile saved','حُفظ الملف الشخصي'))
          })
        }}>
          <div className="form-grid"><label>{t('Display name','اسم العرض')}<input required minLength={2} maxLength={80} value={editName ?? profile.name} onChange={event => setEditName(event.target.value)}/></label>
            <label>{t('Preferred language','اللغة المفضّلة')}<select value={language ?? profile.language} onChange={event => setLanguage(event.target.value as Lang)}><option value="en">English</option><option value="ar">العربية</option></select></label></div>
          <button className="button primary" disabled={summary.loading || action.busy || (editName ?? profile.name).trim().length < 2}>{t('Save profile','احفظ الملف')}</button>
        </form>
      </section>
      {summary.loading && <LoadingState/>}
      {summary.error && <ErrorState message={t('Could not load profile activity.','تعذّر تحميل نشاط الحساب.')} retry={summary.retry}/>}
      <div className="stats"><div><span>{t('Saved journeys','رحلات محفوظة')}</span><strong>{stats?.saved ?? '—'}</strong></div>
        <div><span>{t('Completed journeys','رحلات مكتملة')}</span><strong>{stats?.completed ?? '—'}</strong></div>
        <div><span>{t('Saved on device','محفوظة على الجهاز')}</span><strong>{app.saved.length}</strong></div></div>
    </> : <div className="split-layout">
      <section className="panel stack"><h2>{register ? t('Create an account','أنشئ حساباً') : t('Sign in','سجّل الدخول')}</h2>
        <p>{t('Guest discovery is available without signing in.','يمكنك الاستكشاف كضيف دون تسجيل الدخول.')}</p>
        <form className="stack" onSubmit={event => {
          event.preventDefault()
          const credentials = { email,password,name }
          submit(() => register ? api.auth.register(credentials) : api.auth.signIn(credentials),() => {
            setPassword('')
            if (returnPath) navigate(returnPath)
          })
        }}>
          {register && <label>{t('Display name','اسم العرض')}<input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={event => setName(event.target.value)}/></label>}
          <label>{t('Email','البريد الإلكتروني')}<input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" maxLength={254}/></label>
          <label>{t('Password','كلمة المرور')}<input type="password" required value={password} minLength={register ? 8 : undefined} maxLength={128} onChange={event => setPassword(event.target.value)} autoComplete={register ? 'new-password':'current-password'}/></label>
          <div className="actions"><button className="button primary" disabled={action.busy}>{register ? t('Create account','أنشئ حساباً') : t('Sign in','سجّل الدخول')}</button>
            <button type="button" className="button outline" disabled={action.busy} onClick={() => { setPassword(''); setRegister(!register); action.setError('') }}>{register ? t('Use an existing account','استخدم حساباً موجوداً') : t('Create an account','أنشئ حساباً')}</button></div>
        </form>
      </section>
    </div>}
    <div className="theme-grid">
      <Link to="/passport" className="theme-card"><Stamp size={22}/>{t('Digital passport and impact','الجواز الرقمي والأثر المحلي')}</Link>
      <Link to="/journeys" className="theme-card"><Route size={22}/>{t('Saved and completed journeys','الرحلات المحفوظة والمكتملة')}</Link>
      {profile && <Link to="/feed?mine=1" className="theme-card"><Camera size={22}/>{t('My photo posts','صوري المنشورة')}</Link>}
      {profile?.verifiedGuide && <Link to="/guide" className="theme-card"><Users size={22}/>{t('Guide dashboard','لوحة المرشد')}</Link>}
      {profile?.role === 'admin' && <Link to="/admin" className="theme-card"><ShieldCheck size={22}/>{t('Admin dashboard','لوحة الإدارة')}</Link>}
      {!profile && <Link to="/explore" className="theme-card"><Globe2 size={22}/>{t('Explore as a guest','استكشف كضيف')}</Link>}
    </div>
    {!!app.saved.length && <><h2><Bookmark size={19}/> {t('Saved places','الأماكن المحفوظة')}</h2><div className="card-grid">{app.places.filter(place => app.saved.includes(place.id)).map(place => <PlaceCard place={place} key={place.id}/>)}</div></>}
  </div>
}
