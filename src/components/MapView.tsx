import { lazy, Suspense } from 'react'
import type { ComponentProps } from 'react'
import { LoadingState } from './ui'
const InteractiveMap = lazy(() => import('./InteractiveMap'))
export default function MapView(props: ComponentProps<typeof InteractiveMap>) {
  return <Suspense fallback={<LoadingState/>}><InteractiveMap {...props}/></Suspense>
}
