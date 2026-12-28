import { useOutletContext } from 'react-router-dom'
import { useLanguage } from '../lib/i18n'
import Jerusalem3D from './jerusalem3d/Jerusalem3D.jsx'

export default function VirtualTour() {
  const { lang } = useLanguage()
  const { setTourImmersive } = useOutletContext<{setTourImmersive:(immersive:boolean)=>void}>()
  return <Jerusalem3D lang={lang} onImmersiveChange={setTourImmersive}/>
}
