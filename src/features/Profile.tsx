import { useState } from 'react'
import { Link,useNavigate,useSearchParams } from 'react-router-dom'
import { Bookmark,Camera,Globe2,LogOut,Route,ShieldCheck,Stamp,UserRound,Users } from 'lucide-react'
import { api,demo } from '../lib/api'
import { useLanguage } from '../lib/i18n'
import { useApp,useAction } from '../lib/state'
import type { Lang,Role } from '../lib/types'
import { DemoTag,ErrorState,LoadingState,PageHeading,PlaceCard } from '../components/ui'

export default function ProfilePage() {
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
  if (app.accountLoading) return <LoadingState/>
  return <div className="container page stack">
    <PageHeading title={['Your profile','ملفك الشخصي']} description={['Manage your journeys, saved places and preferences.','أدر رحلاتك وأماكنك المحفوظة وتفضيلاتك.']} action={demo && <DemoTag/>}/>
    {action.error && <ErrorState message={action.error}/>}
    {profile ? <>
      <section className="panel stack">
        <div className="row wrap"><div className="actions"><span className="tool-icon sage"><UserRound size={24}/></span><div><h2>{profile.name}</h2><p>{profile.email} · {profile.role === 'admin' ? t('Administrator','مسؤول') : profile.role === 'guide' ? t('Tour guide','مرشد سياحي') : t('Traveler','مسافر')}</p></div></div>
          <button className="button outline" disabled={action.busy} onClick={() => void action.run(api.auth.logout,() => { app.setProfile(null); setEditName(undefined); setLanguage(undefined) })}><LogOut size={17}/>{t('Log out','سجّل الخروج')}</button></div>
        <form className="stack" onSubmit={event => {
          event.preventDefault()
          const preferred = language ?? profile.language
          void action.run(() => api.auth.update({ ...profile,name:(editName ?? profile.name).trim(),language:preferred }),session => {
            app.setProfile(session?.profile ?? null); setLang(preferred); app.notify(t('Profile saved','حُفظ الملف الشخصي'))
          })
        }}>
          <div className="form-grid"><label>{t('Display name','اسم العرض')}<input required maxLength={60} value={editName ?? profile.name} onChange={event => setEditName(event.target.value)}/></label>
            <label>{t('Preferred language','اللغة المفضّلة')}<select value={language ?? profile.language} onChange={event => setLanguage(event.target.value as Lang)}><option value="en">English</option><option value="ar">العربية</option></select></label></div>
          <button className="button primary" disabled={action.busy || !(editName ?? profile.name).trim()}>{t('Save profile','احفظ الملف')}</button>
        </form>
      </section>
      <div className="stats"><div><span>{t('Saved journeys','رحلات محفوظة')}</span><strong>{app.journeys.length}</strong></div>
        <div><span>{t('Completed journeys','رحلات مكتملة')}</span><strong>{app.journeys.filter(journey => journey.status === 'completed' || journey.completedAt).length}</strong></div>
        <div><span>{t('Saved places','أماكن محفوظة')}</span><strong>{app.saved.length}</strong></div></div>
    </> : <div className="split-layout">
      <section className="panel stack"><h2>{register ? t('Create an account','أنشئ حساباً') : t('Sign in','سجّل الدخول')}</h2>
        <p>{demo ? t('Local demo profiles use an email on this device. Use a sample email.','تستخدم الملفات التجريبية بريداً إلكترونياً على هذا الجهاز. استخدم عنواناً تجريبياً.') : t('Guest discovery is available without signing in.','يمكنك الاستكشاف كضيف دون تسجيل الدخول.')}</p>
        <form className="stack" onSubmit={event => {
          event.preventDefault()
          const credentials = { email,password,name }
          void action.run(() => register ? api.auth.register(credentials) : api.auth.signIn(credentials),session => {
            app.setProfile(session?.profile ?? null)
            if (returnPath) navigate(returnPath)
          })
        }}>
          {register && <label>{t('Display name','اسم العرض')}<input required autoComplete="name" value={name} onChange={event => setName(event.target.value)}/></label>}
          <label>{t('Email','البريد الإلكتروني')}<input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder={demo ? 'traveler@example.com' : undefined}/></label>
          {!demo && <label>{t('Password','كلمة المرور')}<input type="password" required value={password} minLength={register ? 8 : undefined} onChange={event => setPassword(event.target.value)} autoComplete={register ? 'new-password':'current-password'}/></label>}
          <div className="actions"><button className="button primary" disabled={action.busy}>{register ? t('Create account','أنشئ حساباً') : t('Sign in','سجّل الدخول')}</button>
            <button type="button" className="button outline" onClick={() => { setRegister(!register); action.setError('') }}>{register ? t('Use an existing account','استخدم حساباً موجوداً') : t('Create an account','أنشئ حساباً')}</button></div>
        </form>
      </section>
      {demo && <section className="panel stack"><h2>{t('Try a demo role','جرّب دوراً تجريبياً')}</h2>
        {([['tourist','Traveler','مسافر'],['guide','Tour guide','مرشد سياحي'],['admin','Administrator','مسؤول']] as const).map(([role,en,ar]) => <button key={role} className="button outline" disabled={action.busy} onClick={() => void action.run(() => api.auth.demo(role as Role),session => {
          app.setProfile(session?.profile ?? null)
          if (returnPath) navigate(returnPath)
          else if (role !== 'tourist') navigate('/' + role)
        })}>{role === 'admin' ? <ShieldCheck size={18}/> : role === 'guide' ? <Users size={18}/> : <UserRound size={18}/>} {t(en,ar)}</button>)}
      </section>}
    </div>}
    <div className="theme-grid">
      <Link to="/passport" className="theme-card"><Stamp size={22}/>{t('Digital passport and impact','الجواز الرقمي والأثر المحلي')}</Link>
      <Link to="/journeys" className="theme-card"><Route size={22}/>{t('Saved and completed journeys','الرحلات المحفوظة والمكتملة')}</Link>
      {profile && <Link to="/feed?mine=1" className="theme-card"><Camera size={22}/>{t('My photo posts','صوري المنشورة')}</Link>}
      {profile?.role === 'guide' && <Link to="/guide" className="theme-card"><Users size={22}/>{t('Guide dashboard','لوحة المرشد')}</Link>}
      {profile?.role === 'admin' && <Link to="/admin" className="theme-card"><ShieldCheck size={22}/>{t('Admin dashboard','لوحة الإدارة')}</Link>}
      {!profile && <Link to="/explore" className="theme-card"><Globe2 size={22}/>{t('Explore as a guest','استكشف كضيف')}</Link>}
    </div>
    {!!app.saved.length && <><h2><Bookmark size={19}/> {t('Saved places','الأماكن المحفوظة')}</h2><div className="card-grid">{app.places.filter(place => app.saved.includes(place.id)).map(place => <PlaceCard place={place} key={place.id}/>)}</div></>}
  </div>
}
