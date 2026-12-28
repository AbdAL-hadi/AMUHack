import { lazy, Suspense, useLayoutEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Box, Globe2, House, Images, Landmark, Map, MapPinned, Route, Sparkles, UserRound } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import { useApp } from '../lib/state'
import { LoadingState, scrollAppToTop } from './ui'

const Assistant = lazy(() => import('../features/VoiceAssistant'))
export function VoiceAssistantButton() {
  const { t } = useLanguage()
  const { setAssistant } = useApp()
  return <button className="assistant-fab" aria-label={t('Open AI assistant','افتح المساعد الذكي')} onClick={() => setAssistant({})}><Sparkles size={22}/></button>
}
export function BottomNavigation() {
  const { t } = useLanguage()
  const { profile } = useApp()
  return <nav className="bottom-nav" aria-label={t('Main navigation','التنقل الرئيسي')}><div className="bottom-inner">
    <NavLink to="/" end><House size={21}/><span>{t('Home','الرئيسية')}</span></NavLink>
    {profile?.verifiedGuide ? <NavLink to="/guide"><Route size={21}/><span>{t('Guide','الدليل')}</span></NavLink>
      : <NavLink to="/journeys"><Route size={21}/><span>{t('Journey','الرحلة')}</span></NavLink>}
    <NavLink to="/feed"><Images size={21}/><span>{t('Feed','المجتمع')}</span></NavLink>
    <NavLink to="/map"><Map size={21}/><span>{t('Map','الخريطة')}</span></NavLink>
    <NavLink to="/tour"><Box size={21}/><span>{t('3D Tour','جولة ثلاثية الأبعاد')}</span></NavLink>
  </div></nav>
}
export default function AppShell() {
  const { t,lang,setLang } = useLanguage()
  const { profile,assistant,toast } = useApp()
  const { pathname } = useLocation()
  const [tourImmersive,setTourImmersive] = useState(false)
  const immersive = pathname === '/tour' && tourImmersive
  useLayoutEffect(scrollAppToTop,[pathname])
  return <div className={'app-frame' + (immersive ? ' app-shell--jerusalem-immersive' : '')}>
    <a className="skip-link" href="#main-content">{t('Skip to content','تخطَّ إلى المحتوى')}</a>
    <div className="app-scroll" id="app-scroll" tabIndex={0}>
      {!immersive && <header className="site-header"><div className="container header-inner">
        <Link className="brand" to="/" aria-label={t('PalestinePath home','فلسطين باث، الرئيسية')}>
          <span className="brand-icon"><Landmark size={24} strokeWidth={1.65}/></span>
          <span className="national-brand">Palestine<span>Path</span></span>
        </Link>
        <div className="header-actions">
          <button className="language-button" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} aria-label={t('Switch to Arabic','التبديل إلى الإنجليزية')}><Globe2 size={17}/><span lang={lang === 'en' ? 'ar' : 'en'}>{lang === 'en' ? 'العربية' : 'English'}</span></button>
          <Link className="profile-button icon-button" to="/profile" aria-label={t('Profile','الملف الشخصي')}>{profile ? profile.name.slice(0,1).toUpperCase() : <UserRound size={18}/>}</Link>
        </div>
      </div></header>}
      <main id="main-content" tabIndex={-1}><Suspense fallback={<LoadingState/>}><Outlet context={{setTourImmersive}}/></Suspense></main>
    </div>
    {!immersive && <BottomNavigation/>}
    {!immersive && <VoiceAssistantButton/>}
    {!immersive && assistant && <Suspense fallback={null}><Assistant/></Suspense>}
    <div className="toast-slot" role="status">{toast && <div className="toast"><MapPinned size={18}/>{toast}</div>}</div>
  </div>
}
