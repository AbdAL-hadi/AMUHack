import datasetUrl from '../../palestine-tourism-landmarks.json?url'
import { liveDiscovery, requestJson } from './http'
import type { DiscoveredPlace, Point } from './types'

export type CoordinateScope = 'site_reference' | 'locality_reference' | 'governorate_reference'
type Bilingual = { en:string; ar:string }
export interface NationalLandmark {
  id:string; name:Bilingual; description:Bilingual; category:string; routePlanningAllowed:false
  location:{city:string|null; area:Bilingual; governorate:Bilingual; region:string; latitude:number; longitude:number;
    coordinateScope:CoordinateScope; coordinateAccuracy:string; coordinateSource:string; coordinateReferenceName:string; coordinateSourcePublisher?:string}
  sources:{url:string;title:string;publisher?:string}[]
}
export type NationalCatalog = { records:NationalLandmark[]; source:'atlas'|'snapshot' }
export function validateLandmarks(value:unknown):NationalLandmark[] {
  if (!Array.isArray(value) || !value.length || value.some(r => !r?.id || !r.name?.en || !r.name?.ar ||
    !r.description?.en || !r.description?.ar || !r.location?.governorate?.en ||
    !Number.isFinite(r.location.latitude) || !Number.isFinite(r.location.longitude) ||
    r.location.latitude < 31.1 || r.location.latitude > 32.7 || r.location.longitude < 34.15 || r.location.longitude > 35.7 ||
    !['site_reference','locality_reference','governorate_reference'].includes(r.location.coordinateScope) ||
    r.routePlanningAllowed !== false)) throw new Error('Invalid landmark catalog')
  if (new Set(value.map(r=>r.id)).size !== value.length) throw new Error('Duplicate landmark')
  return value
}
export async function loadNationalCatalog():Promise<NationalCatalog> {
  if (liveDiscovery) {
    try {
      const response = await requestJson<{data:unknown;source:string}>('/landmarks','GET',undefined,4000)
      if (response.source === 'atlas') return {records:validateLandmarks(response.data),source:'atlas'}
    } catch { /* explicit snapshot mode below */ }
  }
  const response = await fetch(datasetUrl)
  if (!response.ok) throw new Error('Landmark snapshot unavailable')
  return {records:validateLandmarks(await response.json()),source:'snapshot'}
}

export function groupNationalLandmarks(records:NationalLandmark[]) {
  const groups = new Map<string,NationalLandmark[]>()
  for (const record of records) {
    const key = record.location.latitude + ',' + record.location.longitude
    const entries = groups.get(key) ?? []
    entries.push(record); groups.set(key,entries)
  }
  return Array.from(groups,([key,entries])=>{
    const first = entries[0]
    const point:Point = [first.location.latitude,first.location.longitude]
    const label = entries.length > 1 ? [first.location.coordinateReferenceName + ' (' + entries.length + ')',first.location.area?.ar || first.location.governorate.ar] : [first.name.en,first.name.ar]
    const marker:DiscoveredPlace = {
      id:key,name:[label[0],label[1] + (entries.length > 1 ? ' (' + entries.length + ')' : '')],
      intro:['',''],significance:['',''],neighborhood:[first.location.governorate.en,first.location.governorate.ar],
      categories:[],point,photo:'',minutes:null,cost:null,access:'unknown',family:false,rest:false,
      markerLabel:entries.length > 1 ? String(entries.length) : undefined,
      approximateReference:entries.some(r => r.location.coordinateScope !== 'site_reference'),
    }
    return { key,entries,marker }
  })
}
