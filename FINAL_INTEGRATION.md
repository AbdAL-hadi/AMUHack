# Final integration — verification record (27 Dec 2026)

Tested snapshot: `final-integration` at `d2abb9a8aa77c54d84602a66c39bb20fd1e1fdef`, plus the isolated regression test added in this commit.

## Results

- Frontend and server dependency installation: passed (`npm ci`).
- TypeScript and Vite production build: passed. Vite reports a size warning for the lazy 3D chunk (~615 kB minified); not a build failure.
- Backend test suite: 100/100 passed, including the new isolated smoke workflow.
- Frontend live-AI adapter tests: 4/4 passed.
- Isolated HTTP/WebSocket smoke: passed its contract checks using actual application routes, repository fixtures from project datasets, and synthetic AI provider responses. This is **not** a live-model accuracy test.

| Workflow | Isolated smoke result |
| --- | --- |
| Catalog | 13 nearby verified-labeled source records; 10 hotels, 20 restaurants, 15 shops, 30 reference prices |
| Day planner | 3 allowed stops, 76-minute estimated plan, static-estimate routing |
| Multi-day planner | Two days, 4 unique catalog stops |
| Heritage scanner | Multipart upload and response schema checked; recognition output requires live review |
| Fair-price scanner | Multipart upload and reference matching checked; recognition output requires live review |
| Voice relay | WebSocket ticket, typed question, synthetic audio frames, knowledge lookup and source links checked |

## Limits

No private environment file or live provider credentials were available in the testing workspace. No Atlas writes or real provider calls were made. Local MongoDB memory-server startup failed in this environment (both versions attempted); therefore the Mongo-backed integration suite was not re-run successfully. Chromium's binary could not start, so mobile/browser/microphone verification was not re-run. The source, images and fonts needed for the build/tests were retrieved, but three video assets and the unused raw landmarks source JSON were not mirrored locally. Existing repository assets were not changed.

## Reproduce

From the repository root:
```sh
npm ci
npm --prefix server ci
npm run build
npm --prefix server test
node --test tests/live-ai.mjs
```

The automated isolated regression is `server/test/smokeWorkflow.test.js`. It does not need secrets or a running database.

For the remaining **real** smoke checks, start the server against the authorized AMUHack database with the local `server/.env` configured (`AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `HERITAGE_VISION_PROVIDER=openai-compatible`, Vision endpoint/key/model, and the correct origin). Keep credentials out of Git. From `server/`:

```sh
npm run db:check
node src/scripts/liveSmoke.js --base=http://127.0.0.1:3001 --origin=http://127.0.0.1:5173 --heritage-image=PATH_TO_LANDMARK_JPG --product-image=PATH_TO_LABELED_PRODUCT_JPG --voice
```

Do not seed or reset the shared database for this check. Compare both scanner responses against the submitted images and actual published source data. The script's REVIEW status is intentional (exit 2); it does not certify actual recognition. Test a real spoken bilingual question, microphone permissions, interruption, and hang-up on a phone. For demo evidence, record the AI provider being configured (without revealing keys), a successful itinerary and one sourced assistant response.
