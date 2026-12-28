import test from 'node:test';
import assert from 'node:assert/strict';
import { planTrip, TripValidationError } from '../src/services/tripPlanner.js';
import { validateAiTripPlan } from '../src/services/aiRecommendationService.js';

const place = (number, overrides = {}) => ({
  id: String(number).padStart(24, '0'),
  slug: `place-${number}`,
  name: { ar: `مكان ${number}`, en: `Place ${number}` },
  placeType: 'attraction', category: 'landmark', interests: ['history'], visitMinutes: 30,
  costMinor: 500, currency: 'ILS', openingHours: null, accessibilityStatus: 'unknown',
  dataMode: 'verified',
  location: { type: 'Point', coordinates: [35.22 + number / 10000, 31.77 + number / 10000] },
  ...overrides,
});

const attractions = [
  place(1), place(2), place(3, { interests: ['islamic', 'spirituality'] }),
  place(4, { interests: ['islamic', 'history'] }), place(5, { interests: ['markets', 'food'] }),
  place(6, { interests: ['markets', 'culture'] }), place(7, { interests: ['culture', 'photography'] }),
];
const hotel = place(20, { slug: 'catalog-hotel', placeType: 'hotel', category: 'hotel', interests: ['culture'], costMinor: 20000 });
const restaurants = [
  place(21, { slug: 'catalog-restaurant-a', placeType: 'restaurant', category: 'restaurant', interests: ['food'], costMinor: 4000 }),
  place(22, { slug: 'catalog-restaurant-b', placeType: 'restaurant', category: 'restaurant', interests: ['food'], costMinor: 4500 }),
  place(23, { slug: 'catalog-restaurant-c', placeType: 'restaurant', category: 'restaurant', interests: ['food'], costMinor: 5000 }),
];
const data = { places: [...attractions, hotel, ...restaurants], routeEdges: [] };
const request = {
  days: 3, arrivalDate: '2026-09-22', totalBudgetMinor: 180000, currency: 'ILS', availableHoursPerDay: 6,
  mode: 'automatic', interests: ['history', 'islamic', 'markets'], pace: 'balanced', preferredLanguage: 'ar',
  startLocation: 'Jaffa Gate', sessionId: 'guest-1',
};

test('automatic three-day trip creates normal unique daily journey plans', async () => {
  const trip = await planTrip(request, data);
  assert.equal(trip.journeyPlans.length, 3);
  assert.equal(trip.plannerSource, 'rules');
  assert.deepEqual(trip.dayDefinitions.map(day => day.dayLabel), ['Day 1', 'Day 2', 'Day 3']);
  assert(trip.dayDefinitions.every((day, index) => day.journeyTitle === `${day.dayLabel} — ${day.theme}` && trip.journeyPlans[index].journeyTitle === day.journeyTitle));
  const ids = trip.journeyPlans.flatMap(day => day.orderedStops.map(stop => stop.placeId));
  assert.equal(ids.length, new Set(ids).size);
  assert(trip.journeyPlans.every(day => day.preferences.sessionId === 'guest-1'));
});

test('custom three-day trip respects each day interests', async () => {
  const trip = await planTrip({
    ...request, mode: 'custom', interests: undefined,
    customDays: [{ day: 1, interests: ['history'] }, { day: 2, interests: ['islamic'] }, { day: 3, interests: ['markets'] }],
  }, data);
  assert.deepEqual(trip.dayDefinitions.map(day => day.interests), [['history'], ['islamic'], ['markets']]);
  assert(trip.journeyPlans[1].orderedStops.every(stop => stop.interests.includes('islamic')));
});

test('trip validation rejects invalid days and budget', async () => {
  await assert.rejects(planTrip({ ...request, days: 11 }, data), error => error instanceof TripValidationError && error.errors.some(item => item.field === 'days'));
  await assert.rejects(planTrip({ ...request, totalBudgetMinor: 0 }, data), error => error instanceof TripValidationError && error.errors.some(item => item.field === 'totalBudgetMinor'));
});

test('AI trip validator rejects unknown and duplicate attraction ids', () => {
  assert.equal(validateAiTripPlan({ days: [{ day: 1, placeIds: ['999999999999999999999999'] }] }, attractions, 1).valid, false);
  assert.equal(validateAiTripPlan({ days: [{ day: 1, placeIds: [attractions[0].id] }, { day: 2, placeIds: [attractions[0].id] }] }, attractions, 2).valid, false);
});

test('AI failure and invalid output fall back to deterministic rules', async () => {
  const failed = await planTrip(request, data, { aiRecommendationService: { async planTrip() { return { source: 'rules', warnings: ['provider failed'] }; } } });
  assert.equal(failed.plannerSource, 'rules');
  assert(failed.warnings.includes('provider failed'));
  const invalid = await planTrip(request, data, { aiRecommendationService: { async planTrip() { return { source: 'ai', result: { days: [{ day: 1, placeIds: ['999999999999999999999999'] }] }, warnings: [] }; } } });
  assert.equal(invalid.plannerSource, 'rules');
  assert(invalid.warnings.some(value => /rejected/i.test(value)));
});

test('hotel and restaurants are selected only from validated catalogs', async () => {
  const trip = await planTrip(request, data);
  assert.equal(trip.hotelRecommendation.placeId, hotel.id);
  assert(trip.restaurantRecommendations.every(item => restaurants.some(candidate => candidate.id === item.recommendation.placeId)));
});

test('budget is calculated on the server from known catalog costs', async () => {
  const trip = await planTrip(request, data);
  const summary = trip.budgetSummary;
  assert.equal(summary.estimatedAccommodationCostMinor, 40000);
  assert.equal(summary.estimatedFoodCostMinor, 13500);
  assert.equal(summary.estimatedTripCostMinor, summary.estimatedAccommodationCostMinor + summary.estimatedFoodCostMinor + summary.estimatedAttractionCostMinor);
  assert.equal(summary.remainingBudgetMinor, request.totalBudgetMinor - summary.estimatedTripCostMinor);
});

test('unknown hospitality costs stay explicit', async () => {
  const unknownData = { ...data, places: data.places.map(item => item.placeType === 'attraction' ? item : { ...item, costMinor: null, currency: null }) };
  const trip = await planTrip(request, unknownData);
  assert.equal(trip.budgetSummary.estimatedTripCostMinor, null);
  assert.equal(trip.budgetSummary.hasUnknownCosts, true);
  assert.deepEqual(trip.budgetSummary.unknownCostCategories, ['accommodation', 'food']);
});

const at = (longitude) => ({ type: 'Point', coordinates: [longitude, 31.7704] });
const nearbyHotel = (id, options) => place(id, { placeType: 'hotel', category: 'hotel', location: at(35.2204), ...options });
const nearbyMeal = (id, options) => place(id, { placeType: 'restaurant', category: 'restaurant', location: at(35.2204), ...options });
const hospitalityData = { routeEdges: [], places: [
  ...attractions,
  nearbyHotel(41, { costMinor: 30000, rating: 4 }),
  nearbyHotel(42, { costMinor: 9000, location: at(35.2215), rating: 4 }),
  nearbyHotel(43, { costMinor: null, currency: null, accommodationType: 'guesthouse' }),
  nearbyHotel(44, { costMinor: 50000, hotelStars: 4, accommodationType: 'hotel' }),
  nearbyMeal(51, { costMinor: 2000, rating: 4.5 }),
  nearbyMeal(52, { costMinor: 2900, cuisineType: { en: 'Regional', ar: 'فلسطيني' } }),
  nearbyMeal(53, { costMinor: 1800, diningType: 'cafe' }),
  nearbyMeal(54, { costMinor: null, currency: null, dietaryOptions: ['vegan'] }),
] };

test('all preferences rank verified metadata in both supported languages', async () => {
  for (const preferredLanguage of ['en', 'ar']) {
    for (const [accommodationPreference, foodPreference, hotelId, restaurantId] of [
      ['automatic', 'automatic', 41, 51],
      ['budget', 'traditional', 42, 52],
      ['guesthouse', 'light', 43, 53],
      ['comfort', 'vegetarian', 44, 54],
    ]) {
      const trip = await planTrip({ ...request, preferredLanguage, accommodationPreference, foodPreference }, hospitalityData);
      const hotel = trip.hotelRecommendation;
      const meals = trip.restaurantRecommendations;
      assert.equal(hotel.placeId, place(hotelId).id);
      assert.equal(meals[0].recommendation.placeId, place(restaurantId).id);
      if (foodPreference !== 'automatic') assert(meals.every(({ recommendation }) =>
        recommendation.placeId === place(restaurantId).id && recommendation.preferenceMatch === 'matched'));
      assert.equal(hotel.preferenceMatch, accommodationPreference === 'automatic' ? 'automatic' : 'matched');
      for (const recommendation of [hotel, ...meals.map(meal => meal.recommendation)]) {
        assert.match(recommendation.explanation, /itinerary/);
        assert.match(recommendation.explanationAr, /مسار/);
      }
    }
  }
});

test('unavailable preferences keep alternatives explicit and never infer vegetarian suitability', async () => {
  const unsupported = {
    ...data, places: [...attractions,
      nearbyHotel(61, { costMinor: null, currency: null, rating: 5 }),
      nearbyHotel(62, { accommodationType: 'guesthouse', dataMode: 'demo' }),
      nearbyHotel(63, { accommodationType: 'guesthouse', location: at(35.45) }),
      nearbyMeal(64, { cuisineType: { en: 'Hummus and local cuisine', ar: 'محلي' } }),
    ],
  };
  for (const accommodationPreference of ['budget', 'comfort', 'guesthouse']) {
    const trip = await planTrip({ ...request, accommodationPreference, foodPreference: 'vegetarian' }, unsupported);
    assert.equal(trip.hotelRecommendation.placeId, place(61).id);
    assert.equal(trip.hotelRecommendation.preferenceMatch, 'alternative');
    assert.equal(trip.hotelRecommendation.unitCostMinorEstimate, null);
    assert.equal(trip.budgetSummary.estimatedTripCostMinor, null);
    assert.deepEqual(trip.restaurantRecommendations, []);
    assert(trip.warnings.some(warning => /does not verify vegetarian meals/.test(warning)));
  }
  const traditional = await planTrip({ ...request, foodPreference: 'traditional' }, unsupported);
  assert.equal(traditional.restaurantRecommendations[0].recommendation.preferenceMatch, 'alternative');
});

test('AI trips pass hospitality preferences to the provider and rank the verified catalog after route planning', async () => {
  const trip = await planTrip({
    ...request, days: 2, accommodationPreference: 'guesthouse', foodPreference: 'vegetarian',
  }, hospitalityData, { aiRecommendationService: { async planTrip({ preferences, candidates }) {
    assert.equal(preferences.accommodationPreference, 'guesthouse');
    assert.equal(preferences.foodPreference, 'vegetarian');
    assert(candidates.every(candidate => candidate.placeType === 'attraction'));
    return { source: 'ai', result: { days: [
      { day: 1, placeIds: [attractions[0].id], interests: ['history'] },
      { day: 2, placeIds: [attractions[1].id], interests: ['history'] },
    ] } };
  } } });
  assert.equal(trip.plannerSource, 'ai');
  assert.equal(trip.hotelRecommendation.placeId, place(43).id);
  assert(trip.restaurantRecommendations.every(item => item.recommendation.placeId === place(54).id));
});

test('one-day trips require no accommodation and invalid preferences fail validation', async () => {
  const trip = await planTrip({ ...request, days: 1 }, hospitalityData);
  assert.equal(trip.hotelRecommendation, null);
  assert.equal(trip.budgetSummary.estimatedAccommodationCostMinor, 0);
  await assert.rejects(planTrip({ ...request, foodPreference: ['vegetarian'], accommodationPreference: 'luxury' }, hospitalityData),
    error => error instanceof TripValidationError &&
      error.errors.some(item => item.field === 'foodPreference') && error.errors.some(item => item.field === 'accommodationPreference'));
});
