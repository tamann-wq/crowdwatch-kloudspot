# CrowdWatch — Crowd Management System

CrowdWatch is a React dashboard for monitoring how busy a venue is. It shows live and historical crowd data for each site:

- current occupancy
- today's footfall
- average dwell time
- hourly occupancy and demographic trends
- a live feed of entries and exits
- a paginated, filterable record of every visit

It was built for the Kloudspot Frontend Engineer assessment. All data comes from the official staging backend (REST and Socket.IO), and nothing is mocked or hardcoded.

## Design

The visual language is called "Precision":

- A cool zinc canvas, white surfaces with hairline borders, and an indigo-violet accent.
- An ink "live" surface for real-time data: the current-occupancy hero card, with a sparkline drawn from today's hourly data.
- Monospace numerals for times, and dark chart tooltips.
- Subtle motion (entrance, shimmer skeletons, a live pulse). It is turned off when the user prefers reduced motion.

The chart colours (occupancy indigo, male teal, female orange) were checked for colour-blind separation and contrast. All text meets WCAG AA.

## Features

**Authentication**
- Email and password login, with field validation, a show/hide password toggle, a loading state and inline errors.
- The login API returns only a token. The user's name, email, role and expiry are read from the token's claims.
- The session survives a page refresh. "Keep me signed in" keeps it across browser restarts.
- The user is signed out automatically when the token expires, or when the server rejects it with `401` or `403 "Invalid or expired token"`.
- A permission `403` (for example, the simulation endpoints) shows an error but does **not** sign the user out.
- Protected routes. After signing in, the user returns to the page they were on.

**Overview dashboard**
- Site selector, built from `GET /api/sites`. The selection is remembered and shared by every page.
- Four KPI cards:
  - **Current occupancy:** live, from Socket.IO. Until the first update arrives, it shows the latest hourly average, labelled as such.
  - **Today's footfall**
  - **Average dwell time**
  - **Today's peak occupancy**
- Comparison with the same elapsed time yesterday, shown only when the backend has data for yesterday. Otherwise the card says *"No previous-day data"*; percentages are never invented.
- Charts:
  - Hourly occupancy chart (Recharts), with the peak labelled.
  - Male and female hourly lines, plus a live male/female split bar.
  - Both charts have tooltips and a **Table** view for accessibility.
- Live panels:
  - **Recent activity:** entries and exits as they happen, for the selected site only.
  - **Zones:** live headcount per zone, with its security level.
- Live connection indicator: Live, Connecting, Reconnecting or Offline, with a retry button. The connection recovers automatically after a network drop.
- Background refresh every 60 seconds. If a refresh fails, the last good data stays on screen with a subtle *"Data may be outdated"* notice and a Retry button.

**Crowd Entries**
- Paginated table from `/api/analytics/entry-exit`. Columns: visitor, gender, zone, entry time, exit time, dwell time, status and severity. Visitors still inside show *"Still inside"* and "—".
- Pagination:
  - Page size 25, 50 (default) or 100; pages start at 1.
  - First, Previous, numbered pages, Next and Last.
  - The page resets to 1 when the site, date range or page size changes.
- Date range: Today, Yesterday, Last 7 days, or custom dates. Dates are calendar days in the **site's** timezone, never the browser's.
- Stable paging: results are fixed to an "as of" time, so pages don't shift while new entries stream in. **Refresh** moves that time forward.
- Mobile shows a card list instead of the table.

**Quality**
- Every time is formatted from the raw UTC timestamps in the site's IANA timezone, with correct daylight-saving handling. The backend's `entryLocal`/`exitLocal` fields are actually UTC, so they are never displayed.
- No stale data: switching site cancels requests still in flight, and responses for an outdated site or page are ignored.
- WCAG 2.1 AA:
  - axe-core reports 0 violations on all pages at 320–1440px.
  - Full keyboard support with visible focus.
  - Labelled controls and an accessible mobile menu drawer.
  - Colour is never the only signal.
- Responsive from 320px to desktop, with no horizontal scrolling.

## Technology stack

React 19 · Vite 8 · JavaScript · Tailwind CSS 4 · Recharts 3 · Axios · Socket.IO Client 4 · React Router 7 · Context API · lucide-react icons · Inter (self-hosted)

Testing: Vitest, Testing Library and jsdom for unit tests; Playwright (`playwright-core`) and axe-core for the staging end-to-end suites.

## Project structure

```
src/
  components/
    alerts/       Recent activity feed, alert rows, severity mapping
    charts/       Chart card (chart/table toggle), occupancy and demographics charts, tooltip, theme
    common/       Button, Card, Badge, Avatar, SegmentedControl, Sparkline, PageHeader, SiteSelector, ConnectionStatus, UserMenu, route guards, state panels…
    dashboard/    KPI card, comparison indicator, live zones
    tables/       Entries table, pagination, date-range filter, simple table
  config/env.js   Reads VITE_ environment variables
  context/        AuthContext, SiteContext, SocketContext (plus their context objects)
  hooks/          useApiQuery, useOverviewAnalytics, useLive (live store selectors), useSites, useAuth…
  layouts/        App shell: sidebar, breadcrumb top bar, mobile menu drawer
  pages/          Login, Overview, CrowdEntries
  services/       api (Axios instance + error handling), auth, sites, analytics, socket, liveStore
  styles/         Tailwind entry + CrowdWatch "Precision" design tokens (colours, motion, skeletons)
  utils/          Timezone maths, formatting, JWT decoding, token storage, date presets
  test/           Vitest setup
  **/*.test.js(x) Unit and component tests, next to the code they test
e2e/              Staging end-to-end suites, runner and screenshot generator
scripts/          verify-api.mjs: prints live API response *structures* (token redacted)
docs/             API_CONTRACTS.md (verified backend contracts), screenshots/
```

## Prerequisites

- Node.js 22.12+ and npm 10+ (the app itself builds on Node 20.19+, but Vitest 5 needs Node 22.12+)
- Network access to the staging API, `https://hiring-dev.internal.kloudspot.com`
- For the end-to-end suites: the staging test account, plus either an installed Chrome or Edge, or Playwright's Chromium (`npx playwright-core install chromium`)

## Local setup

```bash
npm install
cp .env.example .env.local      # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev                     # http://localhost:5173
```

The default `.env.example` values point at the assessment staging API, so the app runs without further changes.

Sign in with the staging test account supplied with the assessment. It is not included in this repository.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | app | REST API base URL |
| `VITE_SOCKET_URL` | app | Socket.IO server (same host as the API) |
| `CW_TEST_EMAIL`, `CW_TEST_PASSWORD` | e2e tests and `scripts/` only | Staging test account. Deliberately **not** `VITE_`-prefixed, so they can never be bundled into the browser build |
| `E2E_BASE_URL` | e2e | App URL to test (default `http://localhost:5173`) |
| `E2E_BROWSER_CHANNEL` | e2e | `msedge` or `chrome` to use an installed browser |

`.env.local` is git-ignored. Only `VITE_` variables reach the browser, so never put secrets in them.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build (`http://localhost:4173`) |
| `npm run lint` | ESLint (app, tests, e2e and scripts) |
| `npm test` | Unit and component tests (offline, fully automated) |
| `npm run test:e2e` | Staging end-to-end suites (see below) |
| `npm run verify:api` | Print the live API response structures, for checking against the contracts |
| `npm run screenshots` | Regenerate `docs/screenshots` |

## Testing

There are two tiers.

**1. Unit and component tests: `npm test`.** These are fully automated and need no network, credentials or browser. They use placeholder config, not your `.env.local`. They cover:
- timezone maths (including half-hour offsets and daylight-saving days)
- formatting
- JWT decoding and expiry
- the live event store (deduplication, separation by site, the 50-item cap, out-of-order events)
- API error classification (session `401`/`403` vs a permission `403` vs network errors)
- the data hook (no stale data across keys, slow responses ignored, keep-previous-data, the stale flag)
- the comparison indicator and the stale-data notice

**2. Staging end-to-end suites: `npm run test:e2e`.** These drive a real browser against a running app and the **real staging backend**. They are automated once started, but they need three things set up first:
1. a running app (`npm run dev`, or `npm run build && npm run preview` with `E2E_BASE_URL=http://localhost:4173`)
2. `CW_TEST_EMAIL` and `CW_TEST_PASSWORD` in `.env.local` or the environment
3. a browser (`E2E_BROWSER_CHANNEL=msedge`/`chrome`, or Playwright's Chromium)

```bash
E2E_BROWSER_CHANNEL=chrome npm run test:e2e              # all suites (bash/zsh)
E2E_BROWSER_CHANNEL=chrome npm run test:e2e -- entries   # one suite
```

```powershell
$env:E2E_BROWSER_CHANNEL = "msedge"; npm run test:e2e    # Windows PowerShell
```

| Suite | Covers |
|---|---|
| `auth` | Validation, wrong password, login, refresh restore, expiry (fabricated test tokens), session vs permission `403`, sign-out across tabs, mobile menu |
| `overview` | KPI values against the API responses, the local-midnight window, charts and table views, live updates, site switching without stale data, error, empty and stale states, reconnection |
| `entries` | Row values against the API records, still-inside and exited visitors, pagination (including rapid out-of-order clicks), date ranges in the site's timezone, site switching, error and empty states, mobile cards |
| `integration` | Socket handshake (`auth.token`), exactly one socket across navigation, no duplicate activity, disconnect on sign-out and session expiry, offline recovery, shared site context, request counts, long values, keyboard use |
| `ui-audit` | axe-core (WCAG 2.1 AA) and horizontal overflow checks on every page at 320, 360, 390, 820 and 1440px |

Notes:
- The suites use the live staging data, so a few checks depend on its state. For example, "a visitor still inside" needs one to exist, and the previous-day comparison branch depends on whether yesterday has data.
- Error, empty and offline states are produced by intercepting requests inside the test. Nothing is written to the backend.
- The simulation endpoints are **never** called.
- Screenshots go to `e2e/.artifacts/`, which is git-ignored because it may contain staging data.
- Exact request counts in `integration` are only checked against the production build. In development, React StrictMode deliberately mounts effects twice.

## API and Socket.IO integration

Verified contracts, with example payloads, are in [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md).

| Endpoint | Used for |
|---|---|
| `POST /api/auth/login` → `{ token }` | Sign in. The token lasts 1 hour; the user details come from its claims |
| `GET /api/sites` | Site selector, timezones, zones |
| `POST /api/analytics/footfall` · `/dwell` | Today's KPIs, plus the same window yesterday for comparison |
| `POST /api/analytics/occupancy` · `/demographics` | Hourly charts and today's peak |
| `POST /api/analytics/entry-exit` | Crowd Entries table (`pageNumber` starts at 1, `pageSize`, `totalPages`, `totalRecords`) |

All analytics requests send `{ siteId, fromUtc, toUtc }` in UTC milliseconds, computed from midnight in the site's timezone.

**Socket.IO:**
- Connects to the same host as the API with `socket.io-client` v4, passing `io(url, { auth: { token } })` with the raw token and no `Bearer` prefix.
- There is one connection per signed-in session. It reconnects automatically and is closed on sign-out or session expiry.
- `live_occupancy` events `{ ts, siteId, siteOccupancy, zoneId, zoneOccupancy, genderCount }` drive the live KPI, the gender split and the zones panel.
- `alert` events `{ ts, eventId, direction, personName, severity, zoneName, siteId, siteName, … }` drive Recent activity.
- Events arrive for **all** sites, so they are stored per site and filtered by the selected site.

## Known backend limitations

- **No simulation access.** The test account gets `403 "You are not authorised to run simulation"` from `/api/sim/start` and `/sim/stop`, so the UI has no simulation controls. The simulator was already running on staging.
- **No history before 15 Dec 2026, 07:07 UTC.** Until there is, the previous-day comparisons show *"No previous-day data"*, and the hourly charts show the backend's zero values for earlier hours.
- **No endpoint for current occupancy.** It comes only from `live_occupancy`. Before the first event, the card shows the latest hourly average, clearly labelled.
- **No history for alerts.** Recent activity only contains events received since sign-in, up to 50 per site.
- **No search, gender or severity filters in `entry-exit`.** The UI offers none, because filtering only the current page would be misleading.
- **`entryLocal`/`exitLocal` are UTC, not site-local.** The UI formats from `entryUtc`/`exitUtc` instead.
- **No refresh token.** Users must sign in again after 1 hour. The token is kept in Web Storage, because an httpOnly cookie would need backend support.
- **Inconsistent error bodies.** The backend uses both `{ errorMessage }` and `{ message }`, and an expired token returns `403`, not `401`. Both are handled.

## Known test-environment observation

Once during development, an end-to-end run against the **dev server** showed a Recent activity count of 1 while the page's socket had received 7 alerts.

It could not be reproduced afterwards:
- in two further dev runs or any production-build runs
- in two 40-second side-by-side comparisons with an independent socket
- in a test that hot-reloaded `SocketContext` mid-session

Deduplication, separation by site and the 50-item cap are covered by unit tests, and every later run matched the received `eventId`s exactly. The cause remains unconfirmed. The dev server was shared with an open editor at the time, so a mid-run reload is a plausible but unproven explanation.
