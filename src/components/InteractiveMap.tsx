import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed } from 'lucide-react'
import { center } from '../lib/catalog'
import { useLanguage } from '../lib/i18n'
import type { DiscoveredPlace, EventItem, Point } from '../lib/types'

interface MapProps {
  places?:DiscoveredPlace[]; route?:Point[]; user?:Point; picked?:Point; selected?:string
  onSelect?:(place:DiscoveredPlace) => void; onPick?:(point:Point) => void; onLocate?:() => void
  events?:EventItem[]; onEventSelect?:(event:EventItem)=>void
  numbered?:boolean; illustrative?:boolean; height?:number
}
const tiles = import.meta.env.VITE_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export default function InteractiveMap({ places=[],events=[],route=[],user,picked,selected,onSelect,onEventSelect,onPick,onLocate,numbered,illustrative,height=360 }: MapProps) {
  const { t } = useLanguage()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const overlay = useRef<L.LayerGroup | null>(null)
  const [tileFailed,setTileFailed] = useState(false)
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick
  useEffect(() => {
    if (!container.current) return
    const instance = L.map(container.current,{ scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false }).setView(center,15,{ animate:false })
    map.current = instance
    const layer = L.tileLayer(tiles,{ maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
    layer.on('tileerror',() => setTileFailed(true)).on('tileload',() => setTileFailed(false)).addTo(instance)
    overlay.current = L.layerGroup().addTo(instance)
    instance.on('click',event => onPickRef.current?.([event.latlng.lat,event.latlng.lng]))
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(container.current)
    return () => { observer.disconnect(); instance.remove(); map.current = null; overlay.current = null }
  },[])
  const pins = places.filter(place => place.point && place.mapVisible !== false)
  const mapPoints = [...pins.flatMap(place => place.point ? [place.point] : []),...events.flatMap(event => event.point ? [event.point] : [])]
  const scope = JSON.stringify(route.length ? route : mapPoints.length ? mapPoints : picked && !onPick ? [picked] : [])
  useEffect(() => {
    const points = JSON.parse(scope) as Point[]
    if (points.length > 1) map.current?.fitBounds(L.latLngBounds(points),{ padding:[34,34],maxZoom:16,animate:false })
    else if (points.length === 1) map.current?.setView(points[0],16,{ animate:false })
  },[scope])
  useEffect(() => {
    const group = overlay.current
    if (!group) return
    group.clearLayers()
    if (route.length > 1) L.polyline(route,{ color:'#b17a32', weight:4, dashArray:illustrative ? '6 9' : undefined }).addTo(group)
    pins.forEach((place,index) => {
      if (!place.point) return
      const label = document.createElement('span')
      label.className = 'map-pin' + (place.approximateReference ? ' is-reference' : '') + (selected === place.id ? ' is-selected' : '')
      label.textContent = numbered ? String(index+1) : place.markerLabel || '•'
      const marker = L.marker(place.point,{ icon:L.divIcon({ className:'map-pin-wrap',html:label,iconSize:[32,32],iconAnchor:[16,16] }), title:t(place.name), alt:t(place.name) })
      const tooltip = document.createElement('span')
      tooltip.textContent = t(place.name)
      marker.bindTooltip(tooltip,{ direction:'top',offset:[0,-15] }).addTo(group)
      if (onSelect) marker.on('click',() => onSelect(place))
    })
    for (const event of events) {
      if (!event.point) continue
      const title = document.createElement('span')
      title.textContent = t(event.title)
      const marker = L.circleMarker(event.point,{ radius:9,fillColor:'#9a6834',color:'#fff',weight:2,fillOpacity:1 }).addTo(group)
      marker.bindTooltip(title)
      if (onEventSelect) marker.on('click',() => onEventSelect(event))
    }
    if (user) L.circleMarker(user,{ radius:8,fillColor:'#2867c7',color:'#fff',weight:3,fillOpacity:1 }).addTo(group)
    if (picked) L.circleMarker(picked,{ radius:9,fillColor:'#b88a44',color:'#fff',weight:3,fillOpacity:1 }).addTo(group)
  },[places,events,route,user,picked,selected,onSelect,onEventSelect,numbered,illustrative,t])
  useEffect(() => { if (user && onLocate) map.current?.setView(user,16,{ animate:false }) },[user])
  return <div className="map-frame" style={{ '--map-height':height + 'px' } as React.CSSProperties}>
    <div ref={container} className="map-canvas" aria-label={t('Interactive map','خريطة تفاعلية')}/>
    <button type="button" className="map-locate icon-button" aria-label={t('Recenter map','توسيط الخريطة')} onClick={() => {
      if (onLocate) onLocate()
      if (user) map.current?.setView(user,16,{ animate:false })
      else if (!onLocate && mapPoints.length > 1) map.current?.fitBounds(L.latLngBounds(mapPoints),{padding:[34,34],maxZoom:16,animate:false})
      else if (!onLocate) map.current?.setView(picked ?? mapPoints[0] ?? center,16,{ animate:false })
    }}><LocateFixed size={19}/></button>
    {tileFailed && <div className="map-warning" role="status">{t('Basemap unavailable. Place markers can still be used.','خريطة الخلفية غير متاحة. يمكنك استخدام علامات الأماكن.')}</div>}
    {illustrative && route.length > 1 && <div className="map-caption">{t('Illustrative route','مسار توضيحي')}</div>}
  </div>
}
