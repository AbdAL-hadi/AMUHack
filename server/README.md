# AMUHack backend foundation
Imported server modules from the original QudsPath project. The existing AMUHack frontend and the root data/ catalog were kept intact. This branch does not import the old Git history, local credentials, node_modules, or databases.

## Run (separate package)
1. Use Node.js 22.12+ or 24.x.
2. From the repository root, enter `server`. Run `npm ci`.
3. Copy `.env.example` to `.env` locally if it does not already exist. Set a rotated/new connection string for a database user with read/write permissions limited to AMUHack. The application explicitly selects the database `AMUHack`, independent of the URI path. Do not commit the credentials.
4. Run `npm run db:check` to confirm connectivity. Run `npm run db:setup` to load the original sourced Jerusalem catalog and the team's new catalog. These commands do not drop or clear collections. Run `npm run db:seed:catalog` to import only the team's catalog.
5. Start `npm run dev`. Check `http://127.0.0.1:3001/api/health`.
6. Run `npm test` for unit tests, or `npm run test:integration` (requires an available MongoDB test binary).

## Team tourism catalog
The root `data/` JSON datasets are loaded into separate collections with stable record IDs. The import keeps source URLs, verification dates, prices and unknown coordinates unchanged.

| Kind | Collection | Records in initial dataset | Read API |
| --- | --- | ---: | --- |
| Hotels | tourism_hotels | 10 | GET /api/catalog/hotels |
| Restaurants | tourism_restaurants | 20 | GET /api/catalog/restaurants |
| Local shops | tourism_local_shops | 15 | GET /api/catalog/local-shops |
| Fair prices | tourism_fair_prices | 30 | GET /api/catalog/fair-prices |

These endpoints accept `page` (default 1) and `limit` (default 50, maximum 100), returning { data, total, page, limit }. The information spans multiple Palestinian cities and product markets. It remains separate from the Jerusalem walking-route graph and the existing price matcher until the feature owners integrate region selection and source-aware pricing. Unknown fields remain unknown. The catalog is read-only in these APIs; rerun the seed after updating the source JSON files.

The root frontend should still be started from the repository root with its own npm scripts.

## Integration boundary
This is the original backend foundation. Its API paths (including /api prefix), response fields, coordinate order, identity/role names, monetary units, and schemas must be reconciled with the new frontend's `src/lib/api.ts` and `src/lib/types.ts`. The new frontend remains in demo mode by default; do not set VITE_API_URL until the required adapter/endpoints are ready. The AI voice and translation features need separate implementation, along with dynamic replanning and the new datasets. No connection to the original database is required.
