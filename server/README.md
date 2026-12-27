# AMUHack backend foundation
Imported server modules from the original QudsPath project. The existing AMUHack frontend and the root data/ catalog were kept intact. This branch does not import the old Git history, local credentials, node_modules, or databases.

## Run (separate package)
1. Use Node.js 22.12+ or 24.x.
2. From the repository root, enter `server`. Run `npm ci`.
3. Copy `.env.example` to `.env` locally if it does not already exist. Set a rotated/new connection string for a database user with read/write permissions limited to AMUHack. The application explicitly selects the database `AMUHack`, independent of the URI path. Do not commit the credentials.
4. Run `npm run db:check` to confirm connectivity. For a new database that needs data, `npm run db:setup` loads the Jerusalem catalog and the team's catalog. `npm run db:seed:catalog` imports only the team's catalog.
5. Start `npm run dev`. Check `http://127.0.0.1:3001/api/health`.
6. Run `npm test` for unit tests, or `npm run test:integration` (requires an available MongoDB test binary).

### MongoDB DNS

System DNS is used by default. If the network cannot resolve Atlas SRV or TXT records, set `MONGODB_DNS_SERVERS` in the local server environment to a comma-separated list of IPv4 or IPv6 resolver addresses. The API and database scripts use the same connection factory and apply this override only when configured.

## Team tourism catalog
The root `data/` JSON datasets are loaded into separate collections with stable record IDs. The import keeps source URLs, verification dates, prices and unknown coordinates unchanged.

| Kind | Collection | Records in initial dataset | Read API |
| --- | --- | ---: | --- |
| Hotels | tourism_hotels | 10 | GET /api/catalog/hotels |
| Restaurants | tourism_restaurants | 20 | GET /api/catalog/restaurants |
| Local shops | tourism_local_shops | 15 | GET /api/catalog/local-shops |
| Fair prices | tourism_fair_prices | 30 | GET /api/catalog/fair-prices |

These endpoints accept `page` (default 1) and `limit` (default 50, maximum 100), returning { data, total, page, limit }. The information spans multiple Palestinian cities and product markets. The frontend exposes this as a read-only catalog separate from Jerusalem walking routes and the image-based price matcher. Unknown fields remain unknown.

The root frontend should still be started from the repository root with its own npm scripts.

## Integration boundary
Phase 1 connects the frontend to the public places, tourism catalog, events, communities, and guides read APIs. The root Vite server proxies `/api` to this service locally. Refer to the [frontend setup](../README.md#phase-1-backend-integration) for separate-origin deployment and the browser-local features.
