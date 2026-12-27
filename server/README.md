# AMUHack backend foundation
Imported server modules from the original QudsPath project. The existing AMUHack frontend and the root data/ catalog were kept intact. This branch does not import the old Git history, local credentials, node_modules, or databases.

## Run (separate package)
1. Use Node.js 22.12+ or 24.x.
2. From the repository root, enter `server`. Run `npm ci`.
3. Copy `.env.example` to `.env` locally. Configure a fresh database named AMUHack and new service credentials. Do not commit the credentials.
4. With an isolated development database available, use `npm run db:seed` only if you want the legacy demo catalog. This does not yet import the new root `data/` datasets.
5. Start `npm run dev`. Check `http://127.0.0.1:3001/api/health`.
6. Run `npm test` for unit tests, or `npm run test:integration` (requires an available MongoDB test binary).

The root frontend should still be started from the repository root with its own npm scripts.

## Integration boundary
This is the original backend foundation. Its API paths (including /api prefix), response fields, coordinate order, identity/role names, monetary units, and schemas must be reconciled with the new frontend's `src/lib/api.ts` and `src/lib/types.ts`. The new frontend remains in demo mode by default; do not set VITE_API_URL until the required adapter/endpoints are ready. The AI voice and translation features need separate implementation, along with dynamic replanning and the new datasets. No connection to the original database is required.
