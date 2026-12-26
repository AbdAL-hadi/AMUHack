# QudsPath

QudsPath is a mobile-first Jerusalem travel companion built with React, TypeScript, Vite, React Router, Leaflet, OpenStreetMap, Three.js, and Lucide. It runs as a frontend demo without credentials. English and Arabic use the same routes and support LTR and RTL layouts.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. On Windows with a restrictive PowerShell execution policy, use `npm.cmd`. For a production build, run `npm run build`. A deployed static host must serve `index.html` for application routes.

## Demo walkthrough

1. Open **Create a Day Journey**, choose a starting point, and set your time, budget, interests, party size and accessibility preferences. Generate and start the itinerary.
2. On the active journey, enable location if desired. Open **Discover Jerusalem**, select **Use sample photo**, then **Analyze photo**. The sample result links to a real landmark in the catalog.
3. Return to the journey and open **Fair Price Guide**. Select the product sample and compare an offered price with the illustrative range.
4. Open **AI Assistant**, choose **Shorten my itinerary**, then review the proposed route. The route only changes after confirmation.
5. Confirm arrival and mark a stop visited. Complete the journey and open the passport to see the visit stamp and completion badge.
6. Under **Profile**, try the traveler, guide, or administrator demo role. Guests can plan trips and collect stamps in their own local session.

The demo planner uses the submitted constraints and catalog data to calculate stops, order, known costs, and approximate durations. Dashed map lines connect stops and indicate illustrative routes. The demo scanner returns identified, uncertain, and unsupported samples. Uploaded images can be previewed. Their analysis, free-form translation, and live voice require connected services. The map basemap uses public OpenStreetMap tiles when reachable. GPS, browser speech input, and device narration depend on browser support and permission.

Demo profile, journey, feed, event, and management records are stored in the current browser. The demo login is a local profile selector. It has no password storage or identity verification. Guide and admin edits exercise their own local workflows. Admin records form a staging workspace and do not publish to the public demo catalog.

## Backend contract

Copy `.env.example` to `.env.local` and set `VITE_API_URL` to the backend base URL. Build-time variables affect the client bundle, so do not put private keys in any `VITE_*` variable. The frontend expects a backend session cookie and sends requests with credentials. The backend must handle authorization for data and actions, session management, input validation, upload safety, rate limits and the relevant CORS or same-origin configuration.

The typed contract lives in `src/lib/types.ts` and `src/lib/api.ts`. The service methods cover these endpoint groups.

| Domain | Endpoints |
| --- | --- |
| Account | `/auth/session`, `/auth/login`, `/auth/register`, `/auth/profile`, `/auth/logout` |
| Places and plans | `/places`, `/places/saved`, `/journeys`, `/journeys/:id`, `/trips/plan`, `/trips/:id`, `/routes/walking` |
| AI | `/ai/plan`, `/ai/replan`, `/ai/chat`, `/ai/vision`, `/ai/pricing`, `/translation` |
| Voice | `/voice/session`, `/voice/session/:id` |
| Discovery | `/passport`, `/feed`, `/feed/:id`, `/events`, `/events/saved`, `/events/rsvp`, `/communities`, `/stories` |
| Management | `/guide/tours`, `/guide/tours/:id`, `/admin/:collection`, `/admin/:collection/:id` |

The day planner receives the whole preference object, including start/end, dates, times, money, interests, and accessibility. Coordinates use `[latitude, longitude]`. Scanner requests are multipart forms with an `image` file. Voice session creation returns a session ID and a WebSocket signaling URL. The browser sends a JSON start message with language and recorder MIME type, followed by binary audio chunks. The service can return JSON messages with `phase`, `role`, `text`, a proposed change or plan, and optional data-URL audio. Changes stay in review until the user applies them.

For the optional 3D viewer, configure a verified GLB/glTF URL in `VITE_TOUR_MODEL_URL`. Name model nodes `hotspot-<placeId>`, or supply `VITE_TOUR_HOTSPOTS_URL` pointing to JSON entries shaped as `{ "placeId": "dome", "x": 0, "y": 0, "z": 0 }` in model-world coordinates. The viewer loads only when the 3D page is opened with a configured asset.

## Source and media

Feature pages are in `src/features`, shared UI and map components in `src/components`, and typed records, demo data, state and service adapters in `src/lib`. The frontend was created for this request with AI coding assistance. It uses openly licensed photography and font assets. The in-app **Sources and photo credits** page links to the individual image credits and the UNESCO Old City listing. The story clips are silent photo films derived from the credited images.
