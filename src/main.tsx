import { lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter,Link,Route,Routes } from 'react-router-dom'
import { LanguageProvider,useLanguage } from './lib/i18n'
import { AppStateProvider } from './lib/state'
import AppShell from './components/AppShell'
import { EmptyState } from './components/ui'
import Home from './features/Home'
import './styles.css'

const JourneyBuilder = lazy(() => import('./features/JourneyBuilder'))
const Journeys = lazy(() => import('./features/Journeys'))
const ActiveJourney = lazy(() => import('./features/ActiveJourney'))
const TripPlanner = lazy(() => import('./features/TripPlanner'))
const Explore = lazy(() => import('./features/Explore'))
const PlaceDetails = lazy(() => import('./features/Explore').then(module => ({default:module.PlaceDetails})))
const Scanners = lazy(() => import('./features/Scanners'))
const Translation = lazy(() => import('./features/Translation'))
const VirtualTour = lazy(() => import('./features/VirtualTour'))
const CommunityFeed = lazy(() => import('./features/CommunityFeed'))
const Stories = lazy(() => import('./features/Stories'))
const Events = lazy(() => import('./features/Events'))
const TourismCatalog = lazy(() => import('./features/TourismCatalog'))
const CommunityDirectory = lazy(() => import('./features/CommunityDirectory'))
const Passport = lazy(() => import('./features/Passport'))
const Profile = lazy(() => import('./features/Profile'))
const Guide = lazy(() => import('./features/Guide'))
const Admin = lazy(() => import('./features/Admin'))
const Credits = lazy(() => import('./features/Credits'))

function Missing() {
  const { t } = useLanguage()
  return <div className="container page"><EmptyState title={['Page unavailable','الصفحة غير متاحة']}><Link to="/">{t('Return home','عد إلى الرئيسية')}</Link></EmptyState></div>
}
function App() {
  return <BrowserRouter><LanguageProvider><AppStateProvider><Routes><Route element={<AppShell/>}>
    <Route index element={<Home/>}/>
    <Route path="journeys" element={<Journeys/>}/>
    <Route path="journeys/new" element={<JourneyBuilder/>}/>
    <Route path="journeys/curated/:curatedId" element={<JourneyBuilder/>}/>
    <Route path="journeys/:id/edit" element={<JourneyBuilder/>}/>
    <Route path="journeys/:id" element={<ActiveJourney/>}/>
    <Route path="trips/new" element={<TripPlanner/>}/>
    <Route path="trips/:id" element={<TripPlanner/>}/>
    <Route path="explore" element={<Explore key="explore"/>}/>
    <Route path="map" element={<Explore key="map" mapOnly/>}/>
    <Route path="places/:id" element={<PlaceDetails/>}/>
    <Route path="vision" element={<Scanners key="vision"/>}/>
    <Route path="fair-price" element={<Scanners key="price" price/>}/>
    <Route path="translate" element={<Translation/>}/>
    <Route path="tour" element={<VirtualTour/>}/>
    <Route path="feed" element={<CommunityFeed/>}/>
    <Route path="events" element={<Events/>}/>
    <Route path="events/:id" element={<Events/>}/>
    <Route path="catalog/:kind?" element={<TourismCatalog/>}/>
    <Route path="communities" element={<CommunityDirectory key="communities"/>}/>
    <Route path="guides" element={<CommunityDirectory guides key="guides"/>}/>
    <Route path="stories" element={<Stories/>}/>
    <Route path="stories/:id" element={<Stories/>}/>
    <Route path="passport" element={<Passport/>}/>
    <Route path="profile" element={<Profile/>}/>
    <Route path="guide" element={<Guide/>}/>
    <Route path="admin" element={<Admin/>}/>
    <Route path="credits" element={<Credits/>}/>
    <Route path="*" element={<Missing/>}/>
  </Route></Routes></AppStateProvider></LanguageProvider></BrowserRouter>
}
createRoot(document.getElementById('root')!).render(<App/>)
