import { categories, center, dateOffset, places } from './catalog'
import type { Change, DiscoveredPlace, Journey, Place, Plan, Point, Preferences, Revision, Trip, TripInput } from './types'

export function defaults(): Preferences {
  return { startMode:'landmark', startId:'gate', endId:'', minutes:180, date:dateOffset(0), time:'09:00', budget:100,
    interests:[], group:1, pace:'balanced', distance:3, wheelchair:false, family:false, rests:false,
    language:'en', detail:'standard', audio:false, visual:false }
}

export function distance(a: Point, b: Point) {
  const radians = Math.PI / 180
  const h = Math.sin((b[0]-a[0])*radians/2)**2
    + Math.cos(a[0]*radians)*Math.cos(b[0]*radians)*Math.sin((b[1]-a[1])*radians/2)**2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function isWalkingPlace(place:DiscoveredPlace):place is Place {
  return place.point !== null && place.minutes !== null && place.minutes > 0 &&
    place.mapVisible !== false && place.dataMode !== 'demo' && distance(place.point,center) <= 8
}

export function makePlan(stops: Place[], preferences: Preferences, explanation: Plan['explanation'], origin?: Point): Plan {
  const points = [...(origin ? [origin] : []), ...stops.map(stop => stop.point)]
  const km = Math.round(points.reduce((total, point, i) => total + (i ? distance(points[i-1], point) * 1.25 : 0), 0) * 100) / 100
  const speed = { relaxed: 2.5, balanced: 3.5, intensive: 4.5 }[preferences.pace]
  return {
    stops, km, geometry:points, routeKind:'illustrative', explanation,
    minutes:stops.reduce((total, stop) => total + stop.minutes, 0) + Math.ceil(km / speed * 60) + (preferences.rests && stops.length > 1 ? 10 : 0),
    cost:stops.reduce((total, stop) => total + (stop.cost ?? 0) * preferences.group, 0),
    unknownCosts:stops.filter(stop => stop.cost === null).length,
  }
}

const find = (id: string, catalog = places) => catalog.find(place => place.id === id)
function fitsPlan(plan:Plan, preferences:Preferences) {
  return plan.cost <= preferences.budget && plan.minutes <= preferences.minutes && plan.km <= preferences.distance
}
export function planDay(preferences: Preferences, options: { catalog?: Place[]; alternate?: boolean; excluded?: string[]; required?: string } = {}) {
  const { catalog = places, alternate = false, excluded = [], required } = options
  const start = preferences.startMode === 'landmark' ? find(preferences.startId, catalog) : undefined
  const origin = start?.point ?? preferences.startPoint ?? center
  const end = find(preferences.endId, catalog)
  const requiredStop = required ? find(required, catalog) : undefined
  if ((preferences.startMode === 'landmark' && !start) || (preferences.endId && !end) || (required && !requiredStop)) {
    throw new Error('A selected stop is unavailable for a Jerusalem walking route.')
  }
  if (distance(origin,center) > 8) throw new Error('Choose a starting point within Jerusalem.')
  const eligible = (place: Place) => !place.categories.includes('hotel') && !excluded.includes(place.id)
    && (!preferences.wheelchair || place.access === 'step-free') && (!preferences.family || place.family)
  if (end && !eligible(end) || requiredStop && !eligible(requiredStop)) {
    throw new Error('The requested stop conflicts with the current accessibility or visit preferences.')
  }
  const fixed = [start, requiredStop].filter((p): p is Place => !!p && eligible(p) && p.id !== end?.id)
  const stops = [...new Map(fixed.map(stop => [stop.id, stop])).values()]
  const pool = catalog.filter(place => eligible(place) && place.id !== end?.id && !stops.some(s => s.id === place.id))
  const themes = preferences.interests.map(theme => categories[theme])
  const explanation: Plan['explanation'] = [
    alternate ? 'This alternative puts nearby stops first within your selected limits.' : themes.length ? 'The route prioritizes ' + themes.map(theme => theme[0].toLowerCase()).join(', ') + ' within your time, budget and walking preferences.' : 'The route balances historic landmarks and short transfers within your selected limits.',
    alternate ? 'يركز المسار البديل على الأماكن الأقرب ضمن الحدود المحددة.' : themes.length ? 'يركّز المسار على ' + themes.map(theme => theme[1]).join('، ') + ' وفق وقتك وميزانيتك وتفضيلات المشي.' : 'يوازن المسار بين المعالم التاريخية والمسافات القصيرة ضمن الحدود المحددة.',
  ]
  const withEnd = (items: Place[]) => end ? [...items,end] : items
  const fits = (items: Place[]) => fitsPlan(makePlan(withEnd(items),preferences,explanation,origin),preferences)
  if (!fits(stops)) throw new Error('The chosen stops exceed the trip limits. Try a longer visit, a larger budget, or a closer destination.')
  while (pool.length) {
    const last = stops.at(-1)?.point ?? origin
    const score = (place: Place) => place.categories.filter(theme => preferences.interests.includes(theme)).length * (alternate ? 0.15 : 1.3)
      + (preferences.rests && place.rest ? 0.45 : 0) - distance(last, place.point) * (alternate ? 3 : 1.1)
    pool.sort((a,b) => score(b) - score(a))
    const candidate = pool.shift()
    if (candidate && fits([...stops,candidate])) stops.push(candidate)
  }
  if (!withEnd(stops).length) throw new Error('No stop fits these preferences. Try expanding the time, distance or budget.')
  return makePlan(withEnd(stops), preferences, explanation, origin)
}

export function revise(journey: Journey, change: Change, catalog = places): Revision {
  const previous = journey.plan.stops.filter(stop => !journey.visited.includes(stop.id) && !journey.skipped.includes(stop.id))
  if (!previous.length) throw new Error('There are no remaining stops to adjust.')
  const origin = find(journey.visited.at(-1) ?? '',journey.plan.stops)?.point ?? journey.plan.geometry[0] ?? previous[0].point
  const remaining = makePlan(previous,journey.preferences,journey.plan.explanation,origin)
  const spent = journey.plan.stops.filter(stop => journey.visited.includes(stop.id))
    .reduce((sum,stop) => sum + (stop.cost ?? 0) * journey.preferences.group, 0)
  const preferences: Preferences = { ...journey.preferences, startMode:'map', startPoint:origin, startId:'',
    minutes:Math.max(remaining.minutes, 20), budget:Math.max(0,journey.preferences.budget-spent) }
  if (change.kind === 'shorter') preferences.minutes = Math.max(10, remaining.minutes - (change.value ?? Math.ceil(remaining.minutes / 3)))
  if (change.kind === 'lessWalking') preferences.distance = Math.max(0, remaining.km - (change.value ?? remaining.km / 3))
  if (change.kind === 'extraTime') preferences.minutes += change.value ?? 45
  if (change.kind === 'lowerBudget') preferences.budget = change.value ?? Math.floor(remaining.cost * 0.6)
  if (change.kind === 'moreFood') { preferences.interests = ['food']; preferences.minutes += 20 }
  if (change.kind === 'destination') preferences.endId = change.placeId ?? ''
  const excluded = [...journey.visited,...journey.skipped]
  if (excluded.includes(preferences.endId)) preferences.endId = ''
  const keepExisting = change.kind === 'shorter' || change.kind === 'lessWalking' || change.kind === 'lowerBudget'
  const plan = planDay(preferences, { excluded, required:change.kind === 'anotherStop' ? change.placeId : undefined,
    catalog:keepExisting ? previous : [...new Map([...previous,...catalog].map(place => [place.id,place])).values()] })
  const added = plan.stops.filter(stop => !previous.some(before => before.id === stop.id))
  const removed = previous.filter(stop => !plan.stops.some(after => after.id === stop.id))
  if (change.kind === 'shorter' && plan.minutes >= remaining.minutes || change.kind === 'lessWalking' && plan.km >= remaining.km) {
    throw new Error('A shorter route could not be found within these constraints.')
  }
  return { plan, preferences, added, removed }
}

export function revisionJourney(journey: Journey, revision: Revision): Journey {
  const processed = journey.plan.stops.filter(stop => journey.visited.includes(stop.id) || journey.skipped.includes(stop.id))
  return { ...journey, preferences:revision.preferences, plan:{ ...revision.plan, stops:[...processed,...revision.plan.stops] }, currentId:revision.plan.stops[0]?.id }
}

export function makeTrip(input: TripInput, liveCatalog?:DiscoveredPlace[]): Trip {
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > 10) throw new Error('Choose between one and ten days.')
  const available = (liveCatalog ?? places).filter(isWalkingPlace)
  const original = available.find(place => place.categories.includes('hotel'))
  const nightly = input.hotel === 'budget' ? 220 : input.hotel === 'comfort' ? 450 : 310
  const hotel = original ? { ...original,cost:liveCatalog ? null : nightly } : null
  const dining = available.filter(place => liveCatalog ? place.kind === 'restaurant' : place.categories.includes('food'))
    .sort((a,b) => input.food === 'light' ? (a.cost ?? Infinity) - (b.cost ?? Infinity) : (b.cost ?? -1) - (a.cost ?? -1))
    .slice(0,3)
  const stay = input.days === 1 ? 0 : liveCatalog ? null : nightly * (input.days-1)
  const meals = liveCatalog ? null : dining[0]?.cost != null ? dining[0].cost * input.days : null
  const dailyBudget = Math.max(0,Math.floor((input.budget - (stay ?? 0) - (meals ?? 0)) / input.days))
  const used = new Set<string>()
  const days = Array.from({ length:input.days }, (_,i): Journey => {
    const themes = Object.keys(categories).filter(theme => theme !== 'hotel') as Preferences['interests']
    const theme = input.custom ? input.themes[i] : (input.interests.length ? input.interests[i % input.interests.length] : themes[i % themes.length])
    const preferences = { ...defaults(), date:dateOffset(i,input.arrival), minutes:input.hours*60, interests:theme ? [theme] : [], budget:dailyBudget }
    const attractions = available.filter(place => !place.categories.includes('hotel') && !place.categories.includes('food')
      && fitsPlan(makePlan([place],preferences,['',''],center),preferences))
    const unused = attractions.filter(place => !used.has(place.id))
    const catalog = unused.length ? unused : attractions
    const startingPreferences:Preferences = { ...preferences,startMode:'map',startPoint:center }
    const plan = planDay(startingPreferences,{ catalog })
    for (const stop of plan.stops) used.add(stop.id)
    return { id:crypto.randomUUID(), title:theme ? categories[theme] : ['Explore Jerusalem','اكتشف القدس'], preferences:startingPreferences, plan, status:'planned', visited:[], skipped:[] }
  })
  return { id:crypto.randomUUID(), input, days, hotel, dining, costs:{ stay, dining:meals, attractions:days.reduce((total,day) => total + day.plan.cost,0) } }
}
