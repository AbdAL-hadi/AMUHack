# AMUHack: connected AI features
The existing Alquds-Hackathon services are reused by the new TypeScript UI.
- Day planner: POST /api/journeys/preview; validated Gemini ranking, with rules-based alternative.
- Multi-day planner: POST /api/trips/preview; catalog-based, non-repeated attractions. Accommodation and dining are selected by the server based on proximity and budget.
- Heritage: POST /api/discovery/analyze (multipart image, optional language, location and published current-stop context).
- Fair price: POST /api/vision/fair-price (multipart image); legacy price data plus the team's published listings from data/fair_prices.json. Listing prices are not a market survey. Do not generate prices from AI.

## Run locally
Install dependencies: npm ci at the repository root; npm ci in server/.
Copy .env.example to .env and server/.env.example to server/.env.
Set MONGODB_URI to your own authorized AMUHack MongoDB instance, and run npm run db:setup from server/ if the database needs seeding.
For live planning set AI_PROVIDER=gemini, GEMINI_API_KEY and a Gemini model available to your account. Without a working key the server uses rules.
For actual photo recognition set HERITAGE_VISION_PROVIDER=openai-compatible, HERITAGE_VISION_ENDPOINT, HERITAGE_VISION_API_KEY and HERITAGE_VISION_MODEL. The default mock provider does not recognize images.
Never put provider keys in the frontend or commit .env credentials.
Run npm run dev in both root and server/. Keep VITE_API_URL=/api for connected operation. Empty VITE_API_URL enables offline sample mode.
The existing new UI continues saving journeys and trips locally; preview generation uses the backend, not server-side persistence. Online route geometry requires ORS_API_KEY.

## Checks
npm run build; cd server && npm test. To test the four features independently run node --test test/{journeys,trips,discovery,fairPriceService,teamPriceMatching}.test.js in server/.
Real provider tests require credentials and a seeded database.
