# PalestinePath

PalestinePath is a mobile-first AI travel companion for discovering Palestine built with React, TypeScript, Vite, React Router, Leaflet, OpenStreetMap, Three.js, and Lucide. The 390px app supports English, Arabic, LTR, and RTL. The nationwide discovery catalog covers 200 landmarks across 16 governorates; AI walking and multi-day itinerary planning is currently focused on Jerusalem. Home destination cards link directly to the relevant governorate filter. Historic photos are documented on the credits page.

## Run locally

Use Node.js 22.12+ or 24.x for the frontend and backend.

```sh
npm ci
npm run dev
```

Start the API separately using the [backend setup](server/README.md). Vite forwards `/api` to `http://127.0.0.1:3001` by default. Open the local URL printed by Vite. On Windows with a restrictive PowerShell execution policy, use `npm.cmd`. For a production build, run `npm run build`. A deployed static host must serve `index.html` for application routes and forward `/api`, or set a separate API origin at build time.

## Demo walkthrough

1. Open **Create a Day Journey**, choose a starting point, and set your time, budget, interests, party size and accessibility preferences. Generate and start the itinerary.
2. On the active journey, enable location if desired. Open **Discover Jerusalem**, select **Use sample photo**, then **Analyze photo**. The sample result links to a real landmark in the catalog.
3. Return to the journey and open **Fair Price Guide**. Select the product sample and compare an offered price with the illustrative range.
4. Open **AI Assistant**, choose **Shorten my itinerary**, then review the proposed route. The route only changes after confirmation.
5. Confirm arrival and mark a stop visited. Complete the journey and open the passport to see the visit stamp and completion badge.
6. Under **Profile**, try the traveler, guide, or administrator demo role. Guests can plan trips and collect stamps in their own local session.

The demo planner uses the submitted constraints and catalog data to calculate stops, order, known costs, and approximate durations. Dashed map lines connect stops and indicate illustrative routes. The demo scanner returns identified, uncertain, and unsupported samples. Uploaded images can be previewed. Their analysis, free-form translation, and live voice require connected services. The map basemap uses public OpenStreetMap tiles when reachable. GPS, browser speech input, and device narration depend on browser support and permission.

Demo profile, journey, feed, event, and management records are stored in the current browser. The demo login is a local profile selector. It has no password storage or identity verification. Guide and admin edits exercise their own local workflows. Admin records form a staging workspace and do not publish to the public demo catalog.

## Phase 1 backend integration

The frontend uses `/api` on the same origin by default. Set `QUDSPATH_API_PROXY_TARGET` in a local Vite environment file to change the development proxy target. For a separate API deployment, set `VITE_API_URL` to its origin or full API base and set the backend’s `CORS_ORIGIN` to the frontend origin. Set `VITE_API_URL=` explicitly to use the offline demo. Keep private keys and database credentials in server-only configuration.

| Screens | Read endpoints |
| --- | --- |
| Home, Explore, map, place details, and Jerusalem route inputs | `/api/places`, `/api/places/:id` |
| Palestine tourism and reference price catalog | `/api/catalog/hotels`, `/api/catalog/restaurants`, `/api/catalog/local-shops`, `/api/catalog/fair-prices` |
| Home events, event list and details, and map event pins | `/api/events`, `/api/events/:id` |
| Public directories and event communities | `/api/communities`, `/api/guides` |

The client is in `src/lib/http.ts` and the wire adapters are in `src/lib/discovery.ts`. The walking planner uses eligible Jerusalem locations from `/api/places`. The Palestine tourism catalog has its own pages and does not supply walking stops. The UI displays available sources, verification dates, and confidence. Missing hours, prices, and coordinates remain unknown.

Account and role demos, saved places and events, stored journeys and trips, guide/admin editing, feed posting, and passport progress remain browser-local. Itinerary calculations, scanner samples, assistant text, and phrase translation still use local logic. Live voice, free-form translation, uploaded-image analysis, and turn-by-turn routing are outside this read integration.

The **3D Tour** at `/tour` uses the original Alquds-Hackathon first-person Jerusalem experience. `npm run dev` and `npm run build` automatically prepare the exact optimized model from the pinned original commit (about 91 MiB on the first run). The cached assets are SHA-256-verified and bundled locally into the production build; subsequent starts work offline. No API key or model URL is required. For manual setup run `npm run prepare:3d`; for verification run `npm run test:3d`. See [the migration notes](docs/JERUSALEM_3D.md).

## Source and media

Feature pages are in `src/features`, shared UI and map components in `src/components`, and typed records, demo data, state and service adapters in `src/lib`. The frontend was created for this request with AI coding assistance. It uses openly licensed photography and font assets. The in-app **Sources and photo credits** page links to the individual image credits and the UNESCO Old City listing. The story clips are silent photo films derived from the credited images.
