const JERUSALEM_CENTER = { coordinates: [35.2326, 31.7796] };
const JERUSALEM_RADIUS_METERS = 8000;

function distanceMeters(a, b) {
  const from = a?.coordinates;
  const to = b?.coordinates;
  if (from?.length !== 2 || to?.length !== 2 || !from.every(Number.isFinite) || !to.every(Number.isFinite)) {
    return Number.POSITIVE_INFINITY;
  }
  const radians = value => value * Math.PI / 180;
  const lat = radians(to[1] - from[1]);
  const lon = radians(to[0] - from[0]);
  const arc = Math.sin(lat / 2) ** 2 + Math.cos(radians(from[1])) * Math.cos(radians(to[1])) * Math.sin(lon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(arc)));
}

function publishedCost(place) {
  return place.currency === 'ILS' && Number.isSafeInteger(place.costMinor) && place.costMinor >= 0 ? place.costMinor : null;
}

function cuisineLabels(place) {
  return [place.cuisineType?.en, place.cuisineType?.ar]
    .flatMap(value => typeof value === 'string' ? value.toLowerCase().split(/[/,،;|]+/).map(item => item.trim()) : []);
}

function matches(place, preference, totalCost, allowance) {
  switch (preference) {
    case 'automatic': return true;
    case 'budget': return totalCost !== null && totalCost <= allowance;
    case 'guesthouse': return place.accommodationType === 'guesthouse';
    case 'comfort': return (place.accommodationType ?? place.category) === 'hotel' &&
      Number.isInteger(place.hotelStars) && place.hotelStars >= 4 && place.hotelStars <= 5;
    case 'traditional': return cuisineLabels(place).some(label =>
      ['palestinian', 'palestinian cuisine', 'traditional palestinian', 'traditional palestinian food', 'فلسطيني', 'فلسطينية', 'مطبخ فلسطيني', 'أكل فلسطيني تقليدي'].includes(label));
    case 'light': return ['cafe', 'light_meals'].includes(place.diningType) ||
      cuisineLabels(place).some(label => ['cafe', 'café', 'light meals', 'مقهى', 'وجبات خفيفة'].includes(label));
    case 'vegetarian': return place.dietaryOptions?.some(option => option === 'vegetarian' || option === 'vegan') ||
      cuisineLabels(place).some(label => ['vegetarian', 'vegan', 'نباتي', 'نباتي صرف'].includes(label));
    default: return false;
  }
}

const matchReasons = {
  budget: ['The catalog price fits your accommodation allowance.', 'السعر المدرج ضمن المبلغ المخصص لإقامتك.'],
  guesthouse: ['The catalog lists this place as a guesthouse in Jerusalem.', 'يُدرج الدليل هذا المكان كدار ضيافة في القدس.'],
  traditional: ['The catalog lists Palestinian cuisine.', 'يُدرج الدليل المطبخ الفلسطيني لهذا المكان.'],
  light: ['The catalog lists a café or light meals.', 'يُدرج الدليل هذا المكان كمقهى أو يذكر أنه يقدم وجبات خفيفة.'],
  vegetarian: ['The catalog lists vegetarian or vegan food. Confirm the current menu before visiting.', 'يذكر الدليل توفر طعام نباتي. تحقّق من القائمة الحالية قبل الزيارة.'],
};

function explain({ place, match, budgetRank, rating }, preference) {
  const reasons = [];
  if (!match) {
    reasons.push(['A verified nearby alternative. The catalog does not confirm your selected preference.', 'بديل موثّق بالقرب من المسار. الدليل لا يؤكد مطابقته لتفضيلك.']);
  } else if (preference === 'comfort') {
    reasons.push([`The catalog lists this as a ${place.hotelStars}-star hotel.`, `يُدرج الدليل هذا المكان كفندق من ${place.hotelStars} نجوم.`]);
  } else if (matchReasons[preference]) {
    reasons.push(matchReasons[preference]);
  }
  reasons.push(['Proximity to your itinerary was considered.', 'أُخذ القرب من مسار رحلتك في الحسبان.']);
  if (preference !== 'budget' || !match) {
    reasons.push([
      ['The catalog price fits the planned allowance.', 'السعر المدرج ضمن المبلغ المخصص.'],
      ['The catalog does not list a price.', 'السعر غير مدرج في الدليل.'],
      ['The catalog price exceeds the planned allowance.', 'السعر المدرج يتجاوز المبلغ المخصص.'],
    ][budgetRank]);
  }
  if (rating !== null) reasons.push([`Catalog rating: ${rating}/5.`, `التقييم المدرج: ${rating} من 5.`]);
  return {
    explanation: reasons.map(([en]) => en).join(' '),
    explanationAr: reasons.map(([, ar]) => ar).join(' '),
  };
}

function select(places, { preference, anchors, allowance, units, used }) {
  const ranked = places.flatMap(place => {
    const unitCost = publishedCost(place);
    const totalCost = unitCost === null ? null : unitCost * units;
    const match = Boolean(matches(place, preference, totalCost, allowance));
    // An unverified dining option is unsuitable as a vegetarian recommendation.
    if (preference === 'vegetarian' && !match) return [];
    const budgetRank = totalCost === null ? 1 : totalCost <= allowance ? 0 : 2;
    const distance = anchors.reduce((sum, anchor) => sum + distanceMeters(place.location, anchor), 0) / anchors.length;
    const rating = Number.isFinite(place.rating) && place.rating >= 0 && place.rating <= 5 ? place.rating : null;
    const priceWeight = preference === 'budget' && totalCost !== null ? 450 * totalCost / Math.max(allowance, 1) : 0;
    // Within the same preference and budget band, balance distance, ratings and variety.
    const score = distance - (rating ?? 0) * 140 + priceWeight + (used?.has(String(place.id)) ? 500 : 0);
    return [{ place, unitCost, totalCost, match, budgetRank, distance, rating, score }];
  }).sort((a, b) => Number(b.match) - Number(a.match) || a.budgetRank - b.budgetRank ||
    a.score - b.score || a.place.slug.localeCompare(b.place.slug));
  const selected = ranked[0];
  if (!selected) return null;
  return {
    placeId: String(selected.place.id),
    name: selected.place.name,
    location: selected.place.location,
    costMinorEstimate: selected.totalCost,
    unitCostMinorEstimate: selected.unitCost,
    costKnown: selected.unitCost !== null,
    averageDistanceMeters: Math.round(selected.distance),
    preferenceMatch: preference === 'automatic' ? 'automatic' : selected.match ? 'matched' : 'alternative',
    ...explain(selected, preference),
  };
}

export function planHospitality(places, journeyPlans, preferences) {
  const local = places.filter(place => place.dataMode === 'verified' &&
    distanceMeters(place.location, JERUSALEM_CENTER) <= JERUSALEM_RADIUS_METERS);
  const hotels = local.filter(place => place.placeType === 'hotel');
  const restaurants = local.filter(place => place.placeType === 'restaurant');
  const start = distanceMeters(preferences.startCoordinates, JERUSALEM_CENTER) <= JERUSALEM_RADIUS_METERS
    ? preferences.startCoordinates : JERUSALEM_CENTER;
  const stopsByDay = journeyPlans.map(plan => plan.orderedStops
    .map(stop => stop.location).filter(point => Number.isFinite(distanceMeters(point, JERUSALEM_CENTER))));
  const stops = stopsByDay.flat();
  const nights = preferences.days - 1;
  const hotelRecommendation = nights ? select(hotels, {
    preference: preferences.accommodationPreference, anchors: stops.length ? stops : [start],
    allowance: Math.round(preferences.totalBudgetMinor * 0.4), units: nights,
  }) : null;
  const used = new Set();
  const restaurantRecommendations = stopsByDay.flatMap((dayStops, index) => {
    const recommendation = select(restaurants, {
      preference: preferences.foodPreference, anchors: dayStops.length ? dayStops : [start],
      allowance: Math.round(preferences.totalBudgetMinor * 0.25 / preferences.days), units: 1, used,
    });
    if (!recommendation) return [];
    used.add(recommendation.placeId);
    return [{ day: index + 1, recommendation }];
  });
  return { hotelRecommendation, restaurantRecommendations };
}
