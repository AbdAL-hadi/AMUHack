export type Lang = 'en' | 'ar'
export type Local = [string, string]
export type Point = [number, number]
export type Role = 'tourist' | 'guide' | 'admin'
export type Status = 'planned' | 'active' | 'completed' | 'archived'
export type Category = 'islamic' | 'christian' | 'history' | 'architecture' | 'culture' | 'markets' | 'food' | 'photo' | 'hidden' | 'hotel'

export interface SourceLink { url:string; title?:string; note?:string }
export interface DiscoveredPlace {
  id: string; name: Local; intro: Local; significance: Local; neighborhood: Local
  categories: Category[]; point: Point | null; photo: string; minutes: number | null; cost: number | null
  access: 'step-free' | 'uneven' | 'unknown'; family: boolean; rest: boolean
  hours?: Local; source?: string; video?: string
  markerLabel?:string; approximateReference?:boolean
  backendId?:string; slug?:string; mapVisible?:boolean; priceNote?:string; kind?:string; accessibilityNotes?:Local
  dataMode?:'demo'|'verified'; sources?:SourceLink[]; website?:string; booking?:string
}
export interface Place extends DiscoveredPlace { point:Point; minutes:number }
export type CatalogKind = 'hotels' | 'restaurants' | 'local-shops' | 'fair-prices'
export interface PriceRange { min:number | null; max:number | null; currency:string; unit?:string }
export interface TourismRecord {
  id:string; name:Local; description:Local; category:string; place?:Local; point:Point | null
  image?:string; hours?:Local; price?:PriceRange; sources:SourceLink[]; lastVerified:string; confidence:string; verified?:boolean
  website?:string; phone:string; cuisine:string; stars:number | null; details:string[]; keywords:string[]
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
  explanation: Local; geometry: Point[]; routeKind: 'illustrative' | 'walking'; recommendationSource?:'ai'|'rules'; warnings?:string[]
}

export interface Journey {
  id: string; title: Local; preferences: Preferences; plan: Plan; status: Status
  visited: string[]; skipped: string[]; currentId?: string
  completedAt?: string; estimatedWalkedKm?: number
}

export type AccommodationPreference = 'automatic' | 'budget' | 'guesthouse' | 'comfort'
export type FoodPreference = 'automatic' | 'traditional' | 'light' | 'vegetarian'
export interface TripInput {
  arrival: string; days: number; budget: number; hours: number; hotel: AccommodationPreference; food: FoodPreference
  interests: Category[]; custom: boolean; themes: Category[]
}
export interface TripRecommendation {
  name: Local; placeId?: string; explanation: Local
  cost: number | null; unitCost: number | null; preferenceMatch?: 'automatic' | 'matched' | 'alternative'
}
export interface Trip {
  id: string; input: TripInput; days: Journey[]; hotel?: DiscoveredPlace | null; dining?: DiscoveredPlace[]
  recommendations?: { hotel: TripRecommendation | null; dining: { day: number; recommendation: TripRecommendation }[] }
  plannerSource?:'ai'|'rules'; warnings?:string[]
  costs: { stay: number | null; dining: number | null; attractions: number }
}
export type ChangeKind = 'shorter' | 'lessWalking' | 'extraTime' | 'lowerBudget' | 'moreFood' | 'anotherStop' | 'destination'
export interface Change { kind: ChangeKind; value?: number; placeId?: string }
export interface Revision { plan: Plan; preferences: Preferences; added: Place[]; removed: Place[] }
export interface Profile { id: string; name: string; email: string; language: Lang; role: Role; verifiedGuide:boolean }
export interface Post { id: string; author: string; owner: string; caption: string; image: string; date: string; placeId?: string; journeyId?: string }
export interface Community { id: string; name: Local; description: Local; venue?:string; point?:Point | null; photo?:string; guideId?:string }
export interface PublicGuide { id:string; name:Local; description:Local; communityId?:string; community?:Community; verified?:boolean; photo?:string; languages:string[]; expertise:string[] }
export interface EventItem {
  id: string; title: Local; description: Local; category: string; date: string; time: string; placeId: string; communityId: string
  venue?:string; address?:string; organizer?:string; photo?:string; point?:Point | null; ticket?:string
}
export interface Story { id: string; title: Local; description: Local; kind: 'video' | 'documentary' | 'short' | 'audio'; placeId: string; media?: string; external?: string }
export interface TourDraft { id: string; title: string; notes: string; meeting: Point; stops: string[]; duration: number; capacity: number; status: 'draft' | 'published' | 'archived'; session?: string }
export interface AdminRecord { id: string; title: string; notes: string; state: 'draft' | 'published' | 'archived' }
export type ScanSample = 'landmark' | 'product' | 'uncertain' | 'unsupported'
export type ScanInput = { file: File; sample?: never } | { sample: ScanSample; file?: never }
export interface HeritageResult { status:'identified'|'uncertain'|'unsupported'; placeId?:string; related?:string[]; limitation:Local; confidence?:number; visibleText?:string; subject?:Local; category?:string; explanation?:Local; significance?:Local; retakeHint?:Local }
export type PriceResult =
  | { status: 'estimated'; product: Local; brand?: string; category: Local; size?: Local; confidence?: number; range: [number, number]; match: Local; source: Local; date: string; sourceUrl?:string; referenceConfidence?:string; limitation: Local; phrases: Local[] }
  | { status: 'uncertain' | 'unsupported'; limitation: Local }
export interface VoiceContext { location?: Point; journeyId?: string; stopId?: string; placeId?: string }
export interface AssistantReply { message: Local; change?: Change; plan?: Plan }

