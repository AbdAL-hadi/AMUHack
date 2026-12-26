export type Lang = 'en' | 'ar'
export type Local = [string, string]
export type Point = [number, number]
export type Role = 'tourist' | 'guide' | 'admin'
export type Status = 'planned' | 'active' | 'completed' | 'archived'
export type Category = 'islamic' | 'christian' | 'history' | 'architecture' | 'culture' | 'markets' | 'food' | 'photo' | 'hidden' | 'hotel'

export interface Place {
  id: string; name: Local; intro: Local; significance: Local; neighborhood: Local
  categories: Category[]; point: Point; photo: string; minutes: number; cost: number | null
  access: 'step-free' | 'uneven' | 'unknown'; family: boolean; rest: boolean
  hours?: Local; source?: string; video?: string
}

export interface Preferences {
  startMode: 'landmark' | 'gps' | 'map'; startId: string; startPoint?: Point; endId: string
  minutes: number; date: string; time: string; budget: number; interests: Category[]; group: number
  pace: 'relaxed' | 'balanced' | 'intensive'; distance: number; wheelchair: boolean
  family: boolean; rests: boolean; language: Lang; detail: 'short' | 'standard' | 'detailed'
  audio: boolean; visual: boolean
}

export interface Plan {
  stops: Place[]; minutes: number; km: number; cost: number; unknownCosts: number
  explanation: Local; geometry: Point[]; routeKind: 'illustrative' | 'walking'
}

export interface Journey {
  id: string; title: Local; preferences: Preferences; plan: Plan; status: Status
  visited: string[]; skipped: string[]; currentId?: string
  completedAt?: string; estimatedWalkedKm?: number
}

export interface TripInput {
  arrival: string; days: number; budget: number; hours: number; hotel: string; food: string
  interests: Category[]; custom: boolean; themes: Category[]
}
export interface Trip {
  id: string; input: TripInput; days: Journey[]; hotel: Place; dining: Place[]
  costs: { stay: number; dining: number; attractions: number }
}
export type ChangeKind = 'shorter' | 'lessWalking' | 'extraTime' | 'lowerBudget' | 'moreFood' | 'anotherStop' | 'destination'
export interface Change { kind: ChangeKind; value?: number; placeId?: string }
export interface Revision { plan: Plan; preferences: Preferences; added: Place[]; removed: Place[] }
export interface Profile { id: string; name: string; email: string; language: Lang; role: Role }
export interface Post { id: string; author: string; owner: string; caption: string; image: string; date: string; placeId?: string; journeyId?: string }
export interface Community { id: string; name: Local; description: Local }
export interface EventItem { id: string; title: Local; description: Local; category: string; date: string; time: string; placeId: string; communityId: string }
export interface Story { id: string; title: Local; description: Local; kind: 'video' | 'documentary' | 'short' | 'audio'; placeId: string; media?: string; external?: string }
export interface TourDraft { id: string; title: string; notes: string; meeting: Point; stops: string[]; duration: number; capacity: number; status: 'draft' | 'published' | 'archived'; session?: string }
export interface AdminRecord { id: string; title: string; notes: string; state: 'draft' | 'published' | 'archived' }
export type ScanSample = 'landmark' | 'product' | 'uncertain' | 'unsupported'
export type ScanInput = { file: File; sample?: never } | { sample: ScanSample; file?: never }
export type HeritageResult =
  | { status: 'identified'; placeId: string; confidence?: number; visibleText?: string; related: string[]; limitation: Local }
  | { status: 'uncertain' | 'unsupported'; limitation: Local }
export type PriceResult =
  | { status: 'estimated'; product: Local; brand?: string; category: Local; size?: Local; confidence?: number; range: [number, number]; match: Local; source: Local; date: string; limitation: Local; phrases: Local[] }
  | { status: 'uncertain' | 'unsupported'; limitation: Local }
export interface VoiceContext { location?: Point; journeyId?: string; stopId?: string; placeId?: string }
export interface AssistantReply { message: Local; change?: Change; plan?: Plan }
export interface VoiceSession { id: string; signalingUrl: string }
