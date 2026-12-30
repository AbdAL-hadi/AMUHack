# Deploy PalestinePath on Render

Create one **Node.js Web Service** from the `render-deploy` branch of `AbdAL-hadi/AMUHack`. Use [the Blueprint](../render.yaml) or enter these settings in the Render Dashboard.

| Render setting | Value |
| --- | --- |
| Root directory | Repository root |
| Build command | `npm ci --include=dev && npm ci --prefix server --omit=dev && npm run build` |
| Start command | `node server/src/index.js` |
| Health check path | `/api/health` |
| Instances | One |
| Auto-deploy | Off during branch review |

The server listens on `0.0.0.0` and uses Render’s `PORT`. Express serves `dist`, the REST API, and the voice WebSocket on that port. The browser uses relative `/api` URLs, and the voice client uses `wss://` on the HTTPS site. Keep one instance while voice tickets are kept in memory. [Render web services](https://render.com/docs/web-services) · [WebSockets on Render](https://render.com/docs/websocket)

## Environment variables

| Variable | Value |
| --- | --- |
| `NODE_VERSION` | `24.x` |
| `NODE_ENV` | `production` |
| `SKIP_INSTALL_DEPS` | `true` to use the explicit lockfile installs in the build command |
| `VITE_API_URL` | `/api` at build time |
| `MONGODB_URI` | Set the existing Atlas connection string as a Render secret |
| `GEMINI_API_KEY` | Server secret for live voice, translation, speech playback, both image scanners and itinerary ranking. On Render, explicit provider settings override Gemini defaults. Use `HERITAGE_VISION_PROVIDER=gemini` and `AI_PROVIDER=gemini` to replace mock or rules settings. |
| `CORS_ORIGIN` | Optional HTTPS origin for a custom domain, such as `https://palestinepath.example` |

Render supplies `RENDER_EXTERNAL_URL`, which the API and voice relay use as an allowed browser origin. Render terminates TLS. Login and voice ticket cookies are issued with `Secure` in production. Add any existing routing, image analysis, media storage, or admin API credentials through the Render Dashboard. See the [server environment template](../server/.env.example) for variable names. Keep credentials out of all `VITE_*` variables because Vite publishes them in the frontend bundle. [Render environment variables](https://render.com/docs/environment-variables) · [Render secrets](https://render.com/docs/configure-environment-variables)

## Atlas and the original 3D tour

The application always selects the existing `AMUHack` database. Authorize the service’s outbound IP ranges in the Atlas Network Access settings. Use the same Atlas database credentials as the existing deployment. The build and start commands run no seed or reset scripts. The health check returns HTTP 200 once the Atlas ping succeeds. [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses) · [Render health checks](https://render.com/docs/health-checks)

`npm run build` runs the existing `prebuild` step to download and verify the pinned Jerusalem model. The build environment needs access to `raw.githubusercontent.com` for the initial download. The build serves the verified `scene.gltf`, binary, textures, and license from `dist/models`. [3D preparation and attribution](JERUSALEM_3D.md)

## Verify a deploy

- Open `/`, `/map?scope=jerusalem`, `/trips/new`, and `/tour` directly over HTTPS. Enter the 3D experience and check that the model loads.
- Check `/api/health` for database readiness and `/api/landmarks` for the existing records. An unknown `/api` route should return JSON with HTTP 404.
- Sign in over HTTPS and verify session restoration. Check that an anonymous request to `/api/admin/summary` returns 401 and a signed-in non-admin receives 403. Use an existing admin account to verify authorized access.
- With `GEMINI_API_KEY` set, start a voice call and check the `wss://` connection to `/api/voice/live`.

For a voice upgrade returning 403, inspect the `[voice] upgrade-rejected` reason in the Render logs. The relay checks the ticket cookie, the issuing origin, the account session, and the short-lived ticket proof. It uses Render’s visitor address when available. When the proxy address changes between requests, the relay requires the proof during the upgrade. Diagnostic logs contain fixed reason codes and omit request headers and credentials. For an existing service with auto-deploy disabled, manually deploy the latest commit from `render-deploy` before retesting. [Render ingress headers](https://render.com/articles/how-to-proxy-analytics-through-your-own-domain)

For local production testing, build first and run `node tests/production-smoke.mjs`. The smoke script uses a disposable local MongoDB instance and opens the production build in Chromium. Set `CHROMIUM_PATH` if using an existing Chromium binary.
