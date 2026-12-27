import { useEffect,useRef,useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Expand,Footprints,Minimize2,Orbit,RotateCcw } from 'lucide-react'
import { useLanguage } from '../lib/i18n'
import type { DiscoveredPlace } from '../lib/types'
import { ErrorState,LoadingState } from '../components/ui'

type Hotspot = { placeId:string; x:number; y:number; z:number }
const validHotspots = (value:unknown):value is Hotspot[] => Array.isArray(value) && value.every(
  item => item && typeof item.placeId === 'string' && [item.x,item.y,item.z].every(Number.isFinite))
const directions = [
  ['ArrowLeft','Move left','تحرّك يساراً',ArrowLeft],
  ['ArrowUp','Move forward','تحرّك للأمام',ArrowUp],
  ['ArrowDown','Move backward','تحرّك للخلف',ArrowDown],
  ['ArrowRight','Move right','تحرّك يميناً',ArrowRight],
] as const

export default function ThreeScene({ model,places,selected,setSelected }: { model:string; places:DiscoveredPlace[]; selected:string; setSelected:(id:string)=>void }) {
  const { t } = useLanguage()
  const host = useRef<HTMLDivElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const engine = useRef<{ camera:THREE.PerspectiveCamera; controls:OrbitControls; points:Map<string,THREE.Vector3>; walk:(enabled:boolean)=>void; move:(key:string,held:boolean)=>void } | null>(null)
  const onSelect = useRef(setSelected)
  onSelect.current = setSelected
  const [progress,setProgress] = useState(0)
  const [state,setState] = useState<'loading'|'ready'|'error'>('loading')
  const [walking,setWalking] = useState(false)
  const [fullscreen,setFullscreen] = useState(false)
  function exitFullscreen() {
    setFullscreen(false)
    requestAnimationFrame(() => expandButton.current?.focus({ preventScroll:true }))
  }
  useEffect(() => {
    if (!fullscreen) return
    const close = (event:KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) exitFullscreen() }
    window.addEventListener('keydown',close)
    return () => window.removeEventListener('keydown',close)
  },[fullscreen])
  useEffect(() => {
    const element = host.current
    if (!element) return
    let renderer:THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias:true }) }
    catch { setState('error'); return }
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#c7d5d3')
    const camera = new THREE.PerspectiveCamera(50,1,0.1,10000)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
    renderer.domElement.tabIndex = 0
    element.appendChild(renderer.domElement)
    const controls = new OrbitControls(camera,renderer.domElement)
    controls.enableDamping = true
    scene.add(new THREE.HemisphereLight(0xffffff,0x6d5840,3))
    const observer = new ResizeObserver(() => {
      const { clientWidth:width,clientHeight:height } = element
      if (!width || !height) return
      renderer.setSize(width,height); camera.aspect = width/height; camera.updateProjectionMatrix()
    })
    observer.observe(element)
    const points = new Map<string,THREE.Vector3>()
    const markers:THREE.Mesh[] = []
    let disposed = false
    let geometryScale = 1
    let walkMode = false
    const keys = new Set<string>()
    const disposeScene = (object:THREE.Object3D) => object.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      node.geometry.dispose()
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
        material.dispose()
      }
    })
    const down = (event:KeyboardEvent) => {
      if (walkMode && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(event.key)) { keys.add(event.key); event.preventDefault() }
    }
    const up = (event:KeyboardEvent) => { keys.delete(event.key) }
    const blur = () => keys.clear()
    const hit = (event:PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera)
      const match = ray.intersectObjects(markers)[0]?.object.userData.placeId as string | undefined
      if (match) onSelect.current(match)
    }
    renderer.domElement.addEventListener('keydown',down)
    renderer.domElement.addEventListener('keyup',up)
    renderer.domElement.addEventListener('blur',blur)
    renderer.domElement.addEventListener('pointerup',hit)
    engine.current = {
      camera,controls,points,
      walk:enabled => {
        walkMode = enabled; controls.enablePan = !enabled
        if (enabled) renderer.domElement.focus({ preventScroll:true })
        else keys.clear()
      },
      move:(key,held) => { if (held) keys.add(key); else keys.delete(key) },
    }
    new GLTFLoader().load(model,result => {
      if (disposed) { disposeScene(result.scene); return }
      scene.add(result.scene)
      const bounds = new THREE.Box3().setFromObject(result.scene)
      const center = bounds.getCenter(new THREE.Vector3())
      geometryScale = Math.max(bounds.getSize(new THREE.Vector3()).length(),1)
      controls.target.copy(center)
      camera.position.copy(center).add(new THREE.Vector3(geometryScale*0.55,geometryScale*0.42,geometryScale*0.72))
      camera.near = Math.max(geometryScale/5000,0.001); camera.far = geometryScale*15; camera.updateProjectionMatrix()
      controls.update(); controls.saveState()
      const addHotspot = (item:Hotspot) => {
        const point = new THREE.Vector3(item.x,item.y,item.z)
        points.set(item.placeId,point)
        const marker = new THREE.Mesh(new THREE.SphereGeometry(geometryScale*0.013,16,16),new THREE.MeshBasicMaterial({ color:'#edb657',depthTest:false }))
        marker.position.copy(point); marker.userData.placeId = item.placeId; markers.push(marker); scene.add(marker)
      }
      result.scene.traverse(node => {
        if (node.name.startsWith('hotspot-')) {
          const point = node.getWorldPosition(new THREE.Vector3())
          addHotspot({ placeId:node.name.slice(8),x:point.x,y:point.y,z:point.z })
        }
      })
      const manifest = import.meta.env.VITE_TOUR_HOTSPOTS_URL
      if (manifest) void fetch(manifest).then(response => response.ok ? response.json() : []).then((items:unknown) => {
        if (!disposed && validHotspots(items)) items.forEach(addHotspot)
      }).catch(() => undefined)
      setState('ready')
    },event => { if (!disposed && event.total) setProgress(Math.round(event.loaded/event.total*100)) },() => { if (!disposed) setState('error') })
    const step = () => {
      if (keys.size) {
        const forward = camera.getWorldDirection(new THREE.Vector3()); forward.y = 0; forward.normalize()
        const right = new THREE.Vector3().crossVectors(forward,camera.up)
        const movement = new THREE.Vector3()
        if (keys.has('w') || keys.has('ArrowUp')) movement.add(forward)
        if (keys.has('s') || keys.has('ArrowDown')) movement.sub(forward)
        if (keys.has('d') || keys.has('ArrowRight')) movement.add(right)
        if (keys.has('a') || keys.has('ArrowLeft')) movement.sub(right)
        movement.multiplyScalar(geometryScale*0.002); camera.position.add(movement); controls.target.add(movement)
      }
      controls.update(); renderer.render(scene,camera)
    }
    renderer.setAnimationLoop(step)
    return () => {
      disposed = true; observer.disconnect(); controls.dispose()
      renderer.setAnimationLoop(null); disposeScene(scene); renderer.dispose(); renderer.domElement.remove(); engine.current = null
    }
  },[model])
  useEffect(() => {
    const current = engine.current
    const point = current?.points.get(selected)
    if (current && point) {
      current.camera.position.add(point.clone().sub(current.controls.target))
      current.controls.target.copy(point)
      current.controls.update()
    }
  },[selected,state])
  return <div className={'panel stack scene-panel' + (fullscreen ? ' is-fullscreen':'')}>
    {fullscreen && <div className="row scene-heading">
      <h2>{t('3D Tour','جولة ثلاثية الأبعاد')}</h2>
      <button type="button" className="icon-button" autoFocus aria-label={t('Exit fullscreen','الخروج من ملء الشاشة')} onClick={exitFullscreen}><Minimize2 size={19}/></button>
    </div>}
    <div className="scene-view">
      <div ref={host} className="scene" aria-label={t('Interactive 3D scene','مشهد تفاعلي ثلاثي الأبعاد')}/>
      {walking && <div className="scene-movement" role="group" aria-label={t('Walking controls','أزرار المشي')}>
        {directions.map(([key,name,arabic,Icon]) => <button key={key} type="button" className="icon-button" aria-label={t(name,arabic)}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); engine.current?.move(key,true) }}
          onLostPointerCapture={() => engine.current?.move(key,false)}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') engine.current?.move(key,true) }}
          onKeyUp={() => engine.current?.move(key,false)}
          onBlur={() => engine.current?.move(key,false)}><Icon size={18}/></button>)}
      </div>}
    </div>
    {state === 'loading' && <LoadingState label={t('Loading 3D model','جارٍ تحميل النموذج') + (progress ? ' ' + progress + '%' : '…')}/>}
    {state === 'error' && <ErrorState message={t('The model or WebGL viewer is unavailable. Browse the landmark photographs below.','النموذج أو عارض WebGL غير متاح. تصفّح صور المعالم أدناه.')}/>}
    {state === 'ready' && <div className="actions">
      <button className="button outline" onClick={() => { setWalking(!walking); engine.current?.walk(!walking) }}>{walking ? <Orbit size={18}/> : <Footprints size={18}/>} {walking ? t('Orbit controls','تحكم الدوران') : t('First-person controls','تحكم الشخص الأول')}</button>
      <button className="button outline" onClick={() => engine.current?.controls.reset()}><RotateCcw size={17}/>{t('Reset camera','أعد ضبط الكاميرا')}</button>
      {!fullscreen && <button ref={expandButton} className="button outline" onClick={() => setFullscreen(true)}><Expand size={17}/>{t('Fullscreen','ملء الشاشة')}</button>}
      <select value={selected} onChange={event => setSelected(event.target.value)} aria-label={t('Select a landmark','اختر معلماً')}>{places.map(place => <option value={place.id} key={place.id}>{t(place.name)}</option>)}</select>
    </div>}
    {state === 'ready' && <p>{walking ? t('Hold a direction button or use the arrow keys to move. Drag to look around.','اضغط مطولاً على زر اتجاه أو استخدم مفاتيح الأسهم للحركة، واسحب للنظر حولك.') : t('Drag to orbit and scroll or pinch to zoom.','اسحب للتدوير ومرّر أو كبّر بإصبعين للتقريب.')}</p>}
  </div>
}
