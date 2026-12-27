import { getAccount, subscribeAccount } from './auth'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { api, demo } from './api'
import { isWalkingPlace } from './planner'
import type { DiscoveredPlace, Journey, Place, Point, Profile, Trip, VoiceContext } from './types'

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function useResource<T>(load: () => Promise<T>) {
  const [value, setValue] = useState<T>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let relevant = true
    setLoading(true)
    setError('')
    Promise.resolve().then(load).then(result => { if (relevant) setValue(result) })
      .catch(reason => { if (relevant) setError(errorText(reason)) })
      .finally(() => { if (relevant) setLoading(false) })
    return () => { relevant = false }
  },[load,retry])
  return { value, setValue, loading, error, retry:() => setRetry(count => count+1) }
}

export function useAction() {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function run<T>(action: () => Promise<T>, then?: (result: T) => void) {
    setBusy(true)
    setError('')
    try {
      const value = await action()
      then?.(value)
      return value
    } catch (reason) { setError(errorText(reason)); return undefined }
    finally { setBusy(false) }
  }
  return { busy, error, setError, run }
}

interface AppState {
  places: DiscoveredPlace[]; walkingPlaces:Place[]; catalogLoading: boolean; catalogError:string; reloadCatalog: () => void
  journeys: Journey[]; trips: Trip[]; active?: Journey; loading: boolean; error: string; retry: () => void
  profile: Profile | null; accountLoading:boolean; accountError:string
  saved: string[]; savePlace: (id: string) => Promise<void>
  saveJourney: (journey: Journey) => Promise<Journey>; saveTrip: (trip: Trip) => Promise<Trip>
  assistant: VoiceContext | null; setAssistant: (context: VoiceContext | null) => void; location?:Point; setLocation:(point:Point)=>void
  toast: string; notify: (message: string) => void
}
const State = createContext<AppState | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { profile, loading:accountLoading, error:accountError } = useSyncExternalStore(subscribeAccount,getAccount)
  const [assistant,setAssistant] = useState<VoiceContext | null>(() => new URLSearchParams(window.location.search).get('guide')==='1'?{}:null)
  const [location,setLocation] = useState<Point>()
  const [toast,notify] = useState('')
  const catalog = useResource(api.places.list)
  const walkingPlaces = useMemo(() => (catalog.value ?? []).filter(isWalkingPlace),[catalog.value])
  useEffect(() => {
    const refresh = () => { if (!document.hidden) void api.auth.restore() }
    void api.auth.restore()
    window.addEventListener('focus',refresh)
    const timer = window.setInterval(() => { if (getAccount().profile) refresh() },60000)
    return () => {
      window.removeEventListener('focus',refresh)
      window.clearInterval(timer)
    }
  },[])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => notify(''),3400)
    return () => window.clearTimeout(timer)
  },[toast])
  const identity = profile?.id ?? 'guest'
  const loadLibrary = useCallback(async () => ({ ...await api.journeys.list(), identity }),[identity])
  const loadSaved = useCallback(async () => ({ ids:await api.places.saved(), identity }),[identity])
  const library = useResource(loadLibrary)
  const savedPlaces = useResource(loadSaved)
  const journeys = library.value?.identity === identity ? library.value.journeys : []
  const trips = library.value?.identity === identity ? library.value.trips : []
  const saved = savedPlaces.value?.identity === identity ? savedPlaces.value.ids : []
  const active = journeys.find(journey => journey.status === 'active')

  async function saveJourney(journey: Journey) {
    const final = await api.journeys.save(journey)
    library.setValue(current => {
      const collection = current?.identity === identity ? current : { journeys:[], trips:[], identity }
      return { ...collection, journeys:collection.journeys.some(item => item.id === final.id)
        ? collection.journeys.map(item => item.id === final.id ? final : item) : [final,...collection.journeys] }
    })
    return final
  }
  async function saveTrip(trip: Trip) {
    const final = await api.trips.save(trip)
    library.setValue(current => {
      const collection = current?.identity === identity ? current : { journeys:[], trips:[], identity }
      return { ...collection, trips:[final,...collection.trips.filter(item => item.id !== final.id)] }
    })
    return final
  }
  async function savePlace(id: string) {
    const ids = await api.places.save(id,!saved.includes(id))
    savedPlaces.setValue({ ids,identity })
  }
  return <State.Provider value={{ places:catalog.value ?? [], walkingPlaces, catalogLoading:catalog.loading, catalogError:catalog.error,
    reloadCatalog:catalog.retry, journeys,trips,active,loading:accountLoading || library.loading, error:library.error, retry:library.retry, profile,accountLoading,accountError,
    saved,savePlace,saveJourney,saveTrip,assistant,setAssistant,location,setLocation,toast,notify }}>
    {children}
  </State.Provider>
}

export function useApp() {
  const app = useContext(State)
  if (!app) throw new Error('AppStateProvider is required')
  return app
}

export function useLocationFix(watch = false) {
  const [point,setPoint] = useState<Point>()
  const [status,setStatus] = useState<'idle'|'pending'|'ready'|'denied'|'unavailable'>('idle')
  const [enabled,setEnabled] = useState(false)
  const [attempt,setAttempt] = useState(0)
  const { setLocation } = useApp()
  useEffect(() => {
    if (!enabled) return
    if (!navigator.geolocation) { setStatus('unavailable'); return }
    let running = true
    const handleSuccess = ({ coords }: GeolocationPosition) => {
      if (!running) return
      const position:Point = [coords.latitude,coords.longitude]
      setPoint(position); setLocation(position); setStatus('ready')
    }
    const handleFailure = (error: GeolocationPositionError) => { if (running) setStatus(error.code === 1 ? 'denied' : 'unavailable') }
    const options = { enableHighAccuracy:true, timeout:10000, maximumAge:15000 }
    const id = watch ? navigator.geolocation.watchPosition(handleSuccess,handleFailure,options) : undefined
    if (!watch) navigator.geolocation.getCurrentPosition(handleSuccess,handleFailure,options)
    return () => { running = false; if (id !== undefined) navigator.geolocation.clearWatch(id) }
  },[enabled,attempt,watch,setLocation])
  return { point, status, locate:() => { setStatus('pending'); setEnabled(true); setAttempt(value => value+1) } }
}

export function useWalkingRoute(points: Point[], preserved?: boolean) {
  const signature = JSON.stringify(points)
  const load = useCallback(async () => ({
    signature,
    route:demo || preserved || points.length < 2 ? null : await api.routes.walking(JSON.parse(signature) as Point[]),
  }),[signature,preserved,points.length])
  const result = useResource(load)
  return { ...result,value:result.value?.signature === signature ? result.value.route : undefined }
}
