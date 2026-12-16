# CrowdWatch — Verified Backend Contracts

Verified against staging `https://hiring-dev.internal.kloudspot.com` on 2026-12-15, using the
Swagger spec (`/api-docs`) **and** live authenticated calls (`node scripts/verify-api.mjs`).
Status legend: ✅ verified live · 📄 Swagger only · ❓ unknown.

## Conventions
- All times are **UTC epoch milliseconds** (`fromUtc`, `toUtc`, `utc`, `ts`, `entryUtc`, `exitUtc`).
- CORS is open (`Access-Control-Allow-Origin: *`, `content-type, authorization` allowed). ✅
- Error bodies use two shapes — handle both: `{ "errorMessage": "..." }` and `{ "message": "..." }`. ✅

| Status | Body | When |
|---|---|---|
| 401 | `{"message":"Missing Authorization header"}` | No `Authorization` header |
| 403 | `{"message":"Invalid or expired token"}` | Bad / expired JWT (**403, not 401**) |
| 401 | `{"errorMessage":"Invalid credentials"}` | Wrong login |
| 403 | `{"message":"You are not authorised to run simulation"}` | Sim endpoints, role `user` |
| 404 | `{"errorMessage":"Site not found"}` | `GET /api/sites/{id}` unknown id |

## Auth ✅
`POST /api/auth/login` · body `{ email, password }` → `200 { "token": "<JWT>" }`
- Only `token` is returned — **no user object**. User info comes from the JWT payload.
- JWT: `HS256`; claims `sub, email, name, role, iat, exp`. Lifetime **1 hour**. Test user role: `user`.
- No refresh endpoint → on expiry (403 "Invalid or expired token") the client must log in again.
- Send as `Authorization: Bearer <token>`.

## Sites ✅
`GET /api/sites` → array of 5 sites:
```json
{ "siteId": "uuid", "name": "Dubai Mall", "city": "Dubai", "country": "UAE",
  "timezone": "Asia/Dubai",
  "zones": [{ "zoneId": "uuid", "name": "Dubai Mall HIGH Zone", "securityLevel": "high|medium|low" }] }
```
`GET /api/sites/{id}` → same object, 404 if unknown. (Swagger example IDs like `SITE-AE-DXB-001` are not the real IDs — real IDs are UUIDs.)

## Analytics ✅ — body `{ siteId, fromUtc, toUtc }`
| Endpoint | Response |
|---|---|
| `footfall` | `{ siteId, fromUtc, toUtc, footfall: 737 }` |
| `dwell` | `{ siteId, fromUtc, toUtc, avgDwellMinutes: 20.42, dwellRecords: 635 }` |
| `occupancy` | `{ siteId, fromUtc, toUtc, timezone, buckets: [{ utc, local, avg }] }` |
| `demographics` | `{ siteId, fromUtc, toUtc, timezone, buckets: [{ utc, local, male, female }] }` |

- Buckets are **hourly**, aligned to the hour; `avg`/`male`/`female` are hourly **averages** (decimals, e.g. `94.9`).
- Bucket `local` is formatted `dd/MM/yyyy HH:mm:ss` in the **site timezone**.
- Omitting `fromUtc`/`toUtc` on occupancy returns `buckets: []` (no error).
- Unknown `siteId` returns 200 with zeros (no error) — the UI must only send IDs from `/api/sites`.

## Entry–exit (paginated) ✅
Body `{ siteId, fromUtc, toUtc, pageSize (default 50), pageNumber (1-based) }` →
```json
{ "siteId": "...", "fromUtc": 0, "toUtc": 0, "pageSize": 5, "pageNumber": 1,
  "totalRecords": 737, "totalPages": 148,
  "records": [{ "personId": "uuid", "personName": "Robyn Collier", "gender": "male|female",
    "zoneId": "uuid", "zoneName": "Dubai Mall MEDIUM Zone", "severity": "low|medium|high",
    "entryUtc": 1797326625309, "entryLocal": "15/12/2026 09:23:45",
    "exitUtc": null, "exitLocal": null, "dwellMinutes": null }] }
```
- `gender` is returned but is **missing from the Swagger schema**.
- Records are sorted newest entry first. `exitUtc/exitLocal/dwellMinutes` are `null` while the visitor is still inside.
- `entryLocal`/`exitLocal` are **UTC**, not site-local. Confirmed: `entryLocal "15/12/2026 09:55:17"` for
  `entryUtc 2026-12-15T09:55:17Z` at Dubai Mall, where local time is 13:55:17. That is inconsistent with the bucket `local` fields,
  so the UI always formats from the `*Utc` epochs in the site timezone.
- No search / gender / severity filter parameters exist, so the UI offers none (filtering one page would mislead).
- Page beyond range → `records: []`. `pageSize` is not capped (1000 accepted).

## Simulation ✅ (access-restricted)
`GET /api/sim/start`, `GET /api/sim/stop` → the test account gets **403 "You are not authorised to run simulation"**.
Swagger documents `200 {message}` and `409` (already running / not running) for authorised users 📄.
The required role is not documented ❓ (presumably `admin`). The simulator was **already running** on staging during verification.

## Socket.IO ✅
- URL: same host as the API, default path `/socket.io`, Engine.IO v4 → `socket.io-client@4`.
- Auth: **`io(URL, { auth: { token } })` — raw JWT, no `Bearer` prefix.**
  `Authorization: Bearer` header also works, but browsers cannot set it on WebSocket, so `auth.token` is the one to use.
  `auth.token` with a `Bearer ` prefix, `query.token`, and no token are all rejected (`connect_error: "Authentication error"`).
- Events are broadcast for **all sites** → filter client-side by `siteId`.

`alert` (one per entry/exit):
```json
{ "ts": 1797326657348, "eventId": "uuid", "direction": "entry|exit",
  "personId": "uuid", "personName": "Felipe Ratke", "severity": "low|medium|high",
  "zoneId": "uuid", "zoneName": "… MEDIUM Zone", "siteId": "uuid", "siteName": "San Francisco International Airport" }
```
`live_occupancy`:
```json
{ "ts": 1797326657349, "siteId": "uuid", "siteOccupancy": 115,
  "zoneId": "uuid", "zoneOccupancy": 38, "genderCount": { "male": 67, "female": 48 } }
```
- Also emitted (undocumented): `sim:event` — same as `alert` plus `type` (= direction). Not used by the UI.
- Observed rate: ~1 alert/second across all sites.

## Known gaps ❓
- **No REST endpoint for current occupancy.** Live Occupancy comes from `live_occupancy`; until the first event for the
  selected site arrives, the UI shows the latest hourly average, clearly labelled as such.
- **No historical data before 2026-12-15 07:07 UTC** on staging, so "vs yesterday" comparisons have no baseline today.
- Required role for simulation control, and the Figma cURL comments (not accessible).
