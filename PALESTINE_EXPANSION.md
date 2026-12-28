# PalestinePath — nationwide discovery, Jerusalem pilot

PalestinePath expands the existing project into a nationwide heritage discovery experience.
The new map and landmark directory cover the 16 Palestinian governorates (West Bank, East Jerusalem and Gaza Strip).
Jerusalem remains the working AI walking-planner demo; the nationwide discovery catalog is separate from its route graph.

## Coordinate provenance
- 200 records from the team's existing `palestine-tourism-landmarks.json`.
- 37 approximate site reference points (32 original points preserved, 5 additional source references).
- 154 locality/area reference points; these are **not** coordinates of the individual monuments.
- 9 governorate reference points; do not mistake them for site locations.
- All 200 have a coordinate source and reference name; all retain `routePlanningAllowed: false`.
- The map groups identical point locations and exposes coordinate scope and source. It does not claim that sites are accessible, open, safe or suitable for navigation.

Primary locality source: GeoNames (https://www.geonames.org/export/), CC BY 4.0, retrieved via the `all-the-cities` package (PS country records) and supplementary source pages. Governorate points: Open Admin Data (https://openadmindata.org/ps/governorates/), CC BY 4.0. Individual sources are stored in each dataset record. Site data and text remain the original team's bilingual summaries; this change adds mapping reference metadata.

## Import to Atlas
From project root, with the authorized local `server/.env` already configured for AMUHack:
```cmd
npm.cmd --prefix server run db:seed:landmarks -- --dry-run
npm.cmd --prefix server run db:check
npm.cmd --prefix server run db:seed:landmarks
```
The dedicated import validates before writing and upserts by unique id into `AMUHack.tourism_landmarks`. No existing collections are dropped, reset, or overwritten. Repeat imports do not duplicate IDs. Start/restart the API; `GET /api/landmarks` returns the live collection. The national map explicitly shows the saved snapshot if the live API is unavailable or not imported.

## Demo
- Home leads with Palestine-wide discovery and real landscape / archival photos, live-or-snapshot landmark and governorate totals, six featured governorates, and a picker for all 16. Selecting one opens /explore?governorate=… with the matching filter. The Jerusalem pilot section keeps the existing day and multi-day planners accessible.
- New photo sources and licenses are documented in /credits. Photos are historical illustrations, not current conditions; bundled WebP assets are resized from the credited Commons sources.
- /map shows national map, search, governorate filters, grouped markers and bilingual landmark details.
- /map?scope=jerusalem retains the Jerusalem map and existing walking routes.
- /explore shows the national landmark directory. Links from the Jerusalem route flow retain Jerusalem-specific context.
- Do not present the nationwide reference points as verified attraction coordinates or current access information. The map is a discovery feature, not a navigation feature.

Live Atlas import and final phone/browser validation must be performed using the team's authorized environment. No credentials are required for the dry-run or isolated automated regression.
