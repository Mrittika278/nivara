# Blanket Run — Project Activity & Architecture Reference

> **Purpose of this file:** This document is the single source of truth for what is currently implemented in the `blanket-run` project, how the codebase is structured, and what changes have been made over time. Any AI coding agent starting a new session should read this file first to understand the project context and update it after making changes.

---

## 1. Project Overview

**Blanket Run** (`blanket-run`) is a web application for a humanitarian resource network ("HUMANITY IN ACTION — RESOURCE NETWORK"). Its goal is to monitor donated winter resources (blankets, jackets), connect shelters with urgent needs, coordinate volunteers and deliveries, and support smart resource allocation (**RescueMatch**).

At the current stage, the project is a **frontend-only React + TypeScript + Vite prototype** using local component state and static mock data (no backend API or persistent storage yet).

---

## 2. Tech Stack & Tooling

- **Framework:** React `^19.3.1` with TypeScript `~6.0.3`
- **Build Tool:** Vite `^8.4.3` (`@vitejs/plugin-react` `^6.3.1`, `@vitejs/devtools`)
- **Icons:** `lucide-react` `^1.94.0`
- **Maps:** `leaflet` + `@types/leaflet` (OpenStreetMap `tile.openstreetmap.org` tiles, custom animated markers)
- **Routing:** `react-router-dom` `^7.18.8` (wired in `src/main.tsx` and `src/App.tsx` with `NavLink` + `Routes`)
- **Linting:** ESLint `^10.17.0` with `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite` + `@import "tailwindcss"` in `src/index.css`) alongside custom component CSS using `DM Sans` (loaded from Google Fonts)

### Available NPM Scripts (`package.json`)
- `npm run dev` — Start Vite dev server
- `npm run build` — Type-check (`tsc -b`) and build production bundle (`vite build`)
- `npm run lint` — Run ESLint across the project (`eslint .`)
- `npm run preview` — Preview production build locally

---

## 3. Repository & File Structure

```text
blanket-run/
├── index.html                  # HTML entry point (title: "blanket-run", mounts #root)
├── package.json                # Dependencies and npm scripts
├── tsconfig.json               # Root TypeScript project references
├── tsconfig.app.json           # App TypeScript config
├── tsconfig.node.json          # Node/Vite TypeScript config
├── vite.config.ts              # Vite config (react plugin, devtools on 'serve')
├── eslint.config.js            # ESLint flat config for TS/TSX
├── README.md                   # Default Vite + React + TS template README
├── AGENTS.md                   # Agent rule: read & maintain PROJECT_ACTIVITY.md
├── PROJECT_ACTIVITY.md         # This file (architecture + chronological activity log)
├── public/
│   ├── favicon.svg             # Site favicon
│   └── icons.svg               # Template icon sprites
├── amplify.yml                 # AWS Amplify Hosting build specification
├── amplify/                    # AWS Amplify Gen 2 backend (Cognito, DynamoDB, Lambda)
│   ├── backend.ts              # Backend definition wiring auth, data, and functions
│   ├── auth/resource.ts        # Amazon Cognito User Pool (Admin, Shelter, Volunteer groups)
│   ├── data/resource.ts        # DynamoDB Amplify Data schema & group authorization
│   └── functions/
│       ├── reserve-inventory/  # Lambda: atomic DynamoDB TransactWriteCommand reservation
│       └── confirm-delivery/   # Lambda: OTP/QR verification + stock/fulfilment update
└── src/
    ├── main.tsx                # ReactDOM root render wrapped in <BrowserRouter> & <AuthProvider>
    ├── App.tsx                 # Role-guarded App shell, sidebar NavLink navigation, and <Routes>
    ├── index.css               # Tailwind v4 + global styles, Dashboard & Inventory styles
    ├── App.css                 # Unused leftover Vite template CSS (not imported)
    ├── assets/                 # Default Vite/React template assets (hero.png, react.svg, vite.svg)
    ├── context/
    │   └── AuthContext.tsx     # Role-based auth context & route permissions (Admin/Shelter/Volunteer)
    ├── types/
    │   └── domain.ts           # Shared domain types (Inventory, Shelter, Request, Volunteer, Assignment, Reservation, Reallocation)
    ├── services/
    │   ├── storage.ts          # localStorage-backed persistence for all entities
    │   ├── rescueMatch.ts      # Composite scoring & capped allocation engine
    │   ├── reservation.ts      # Conflict-free atomic stock reservation, TTL sweep & idempotency
    │   ├── reallocation.ts     # Dynamic reallocation for uncommitted holds & in-transit recommendations
    │   ├── notifications.ts    # Live event notification bus & unread management
    │   └── geo.ts              # City/centre/shelter coordinate resolution, curved route interpolation & ETA
    ├── components/
    │   ├── ComingSoon.tsx      # Placeholder view (retained for reference)
    │   ├── NotificationBell.tsx # Topbar notification bell with unread badge & audience filters
    │   └── LiveOperationsMap.tsx # Interactive Leaflet map with shelters, centres & real-time moving couriers
    └── pages/
        ├── Login.tsx           # Role-based Sign-In page with quick demo accounts
        ├── Dashboard.tsx       # Admin Dashboard wired to live Inventory, Shelter, Request, Volunteer & Delivery data
        ├── Inventory.tsx       # Inventory Management page (CRUD, search, available vs reserved stock)
        ├── Shelters.tsx        # Shelter Management page (register/edit/delete, requirements panel)
        ├── Requests.tsx        # Emergency Request Management (create/update/cancel, critical alerts)
        ├── Volunteers.tsx      # Volunteer Management (register, sign-in preview, availability, assignments)
        ├── Deliveries.tsx      # Delivery Management (volunteer assignment, status workflow, QR/OTP verification)
        ├── RescueMatch.tsx     # Smart Resource Allocation UI with atomic reservation
        ├── Reservations.tsx    # Stock Reservations ledger & Dynamic Reallocation Advisor
        ├── Analytics.tsx       # Analytics & Impact Dashboard (donations, distribution, volunteer & delivery stats)
        └── Settings.tsx        # Auth & RBAC settings, role switcher, and AWS stack status
```

---

## 4. Currently Implemented Features

### 4.1 App Shell & Sidebar Navigation (`src/App.tsx`)
- **Sidebar (`aside.sidebar`)**:
  - Brand header: `Blanket Run` / `RESOURCE NETWORK` with `Heart` icon.
  - `MAIN MENU` items: `Dashboard` (`/`), `Inventory` (`/inventory`), `Shelters` (`/shelters`), `Volunteers` (`/volunteers`), `Deliveries` (`/deliveries`), `RescueMatch` (`/rescuematch`).
  - Bottom section: `Settings` (`/settings`) link and static user profile (`Administrator` / `Platform Admin`).
- **Navigation Behavior**:
  - Uses `react-router-dom` `<NavLink>` and `<Routes>`.
  - `Dashboard`, `Inventory`, and `Shelters` render full pages; `Volunteers`, `Deliveries`, `RescueMatch`, and `Settings` render `<ComingSoon />` placeholders for upcoming phases.

### 4.2 Dashboard View (`src/pages/Dashboard.tsx`)
- **KPI Stat Cards:** `Total inventory` and `Active shelters` are computed live from `storage.getInventory()` and `storage.getShelters()`; `Volunteers` (`42`) and `Deliveries` (`86`) remain static until Phases 3 and 7.
- **Urgent Shelter Requests Panel:** Dynamically lists top unfulfilled shelter requirements sorted by urgency (`Critical` > `High` > `Medium` > `Low`), with a `View all` link to `/shelters`.
- **RescueMatch & Recent Activity:** Links to `/rescuematch` and displays platform activity rows.

### 4.3 Shelter Management (`src/pages/Shelters.tsx`)
- **CRUD & Validation:** Register new shelters, edit existing shelter details, or delete shelters. Validates required fields, email format, positive capacity, and non-negative occupancy.
- **Search & Filter:** Filter by status (`All`, `Active`, `Full`, `Inactive`) and search by shelter name, city, address, or contact person.
- **Shelter-wise Resource Requirements:** Selecting `View requirements` opens a side panel showing each shelter's blanket/jacket requests, urgency badge, required vs. fulfilled vs. pending quantities, and fulfilment progress bar.
- **Persistence:** Synced to `localStorage` via `src/services/storage.ts`.

### 4.3 Inventory Management Page (`src/pages/Inventory.tsx`)
Rendered when `page === "inventory"`:
- **Data Model (`Item`):**
  - `id: number`
  - `name: string`
  - `category: string` (`"Blanket"` | `"Jacket"`)
  - `quantity: number`
  - `centre: string`
  - `condition: string` (`"Excellent"` | `"Good"` | `"Needs checking"`)
- **Initial State:** Seeded with 4 mock records (`Winter Blankets` 120, `Woollen Blankets` 85, `Winter Jackets` 45, `Cotton Blankets` 12) across `Coimbatore Central`, `Tiruppur Centre`, and `Erode Centre`.
- **Dynamic Summary Cards:**
  - `Total items`: Sum of `item.quantity` formatted with `toLocaleString("en-IN")`.
  - `Inventory categories`: Count of unique `item.category` values.
  - `Low stock records`: Count of items where `item.quantity < 20`.
- **Add Donation Form:** Toggled by the `Add donation` button (`showForm` state). Validates non-empty `name`, `centre`, and `quantity > 0` (using `alert(...)` on invalid input), appends a new `Item` with `id: Date.now()`, resets form fields, and closes the form.
- **Search & Table:**
  - Live case-insensitive search filtering across `item.name`, `item.centre`, and `item.category`.
  - Table columns: `ITEM NAME`, `CATEGORY`, `QUANTITY`, `COLLECTION CENTRE`, `CONDITION`, `STATUS` (`Low stock` badge if `quantity < 20`, otherwise `Available`), and `ACTION` (delete button calling `deleteItem(item.id)`).

### 4.4 Design System & Responsive Layout (`src/index.css`)
- **Color Palette:**
  - Background: `#f6f8f7`
  - Primary text: `#1e3029`
  - Sidebar: `#123c30` (dark forest green) with `#d5f1df` / `#164b38` brand icon accents
  - Primary action button: `#1e6848`
  - Status badges: `#e4f3e8` / `#34764b` (good), `#fff0df` / `#b47728` (low stock)
- **Responsive Breakpoints:**
  - `max-width: 900px`: Narrower sidebar (`190px`), 2-column stats grid, single-column `.content-grid`.
  - `max-width: 650px`: Single-column `.inventory-summary` and `.form-grid`, stacked inventory header/toolbar.
  - `max-width: 600px`: Icon-only compact sidebar (`65px`), condensed spacing, hidden topbar search.

---

### 4.4 Emergency Request Management (`src/pages/Requests.tsx`)
- **CRUD & Lifecycle:** Create blanket/jacket requests for any registered shelter, update quantities/urgency/deadline/notes, cancel requests, or reopen cancelled requests.
- **Automatic Status & Tracking:** Computes `Pending`, `Partially Fulfilled`, and `Fulfilled` from `fulfilledQty / requiredQty` and displays remaining pending units with a progress bar.
- **Filters & Sync:** Filter by status (`Pending`, `Partially Fulfilled`, `Fulfilled`, `Cancelled`), urgency (`Critical`, `High`, `Medium`, `Low`), and search query. Syncs live with both **Dashboard** urgent requests and **Shelters** requirements panel.

### 4.5 Volunteer Management (`src/pages/Volunteers.tsx`)
- **Registration & Local Portal Sign-In:** Register new volunteers with phone, email, city, vehicle type (`Two-Wheeler`, `Car / Hatchback`, `Van / Pickup`, `On Foot`), and availability (`Available`, `On Delivery`, `Offline`). Includes a local email-based Volunteer Sign-In preview bar.
- **Availability & Directory:** Filter volunteers by availability status and search by name, city, email, or vehicle; update availability inline or remove volunteers.
- **Assigned Pickups & Deliveries:** Side panel showing each volunteer's active pickup centres, destination shelters, item quantities, and delivery status.

### 4.6 RescueMatch — Smart Resource Allocation (`src/services/rescueMatch.ts`, `src/pages/RescueMatch.tsx`)
- **Composite Scoring (0–100):** Ranks collection centre inventory against unmet shelter requests using Urgency (`0–35`), Deadline proximity (`0–25`), Delivery feasibility / city & volunteer match (`0–25`), and Unmet demand ratio (`0–15`).
- **Hard Allocation Caps:** Strictly caps recommended and user-adjusted quantities to `min(availableUnreservedStock, unmetDemand)` across greedy passes.
- **Reserve & Allocate:** Reserves stock (`reservedQty`), creates a `DeliveryAssignment`, and assigns the best available local volunteer.

### 4.7 Conflict-Free Inventory Reservation (`src/services/reservation.ts`, `src/pages/Reservations.tsx`)
- **Atomic Reservation & Conflict Guard:** `reserveInventoryAtomically` sweeps expired holds, checks `unreservedStock` (`quantity - reservedQty`) and `unmetDemand`, and commits both the reservation and delivery assignment together.
- **TTL Expiry & Idempotency:** Reservations carry a 15-minute `expiresAt` timestamp and an `idempotencyKey` to deduplicate repeated requests safely without double-reserving stock.
- **Inventory Visibility:** `src/pages/Inventory.tsx` displays `Available / Reserved (total)` stock per item.

### 4.8 Dynamic Reallocation (`src/services/reallocation.ts`, `src/pages/Reservations.tsx`)
- **Uncommitted Hold Recalculation:** Automatically releases or reduces `Active` reservations when a shelter request is cancelled, fulfilled, or reduced.
- **Safe In-Transit Recommendations:** Detects cancelled/fulfilled destinations or higher-priority `Critical` requests for `Picked Up` / `In Transit` deliveries and surfaces explicit **Approve Redirect** / **Keep Current** actions without silently altering confirmed deliveries.

### 4.9 Delivery Management & QR/OTP Verification (`src/pages/Deliveries.tsx`)
- **Volunteer Assignment & Status Workflow:** Assign or reassign volunteers to deliveries and advance status (`Assigned` → `Picked Up` → `In Transit` → `Delivered`).
- **QR/OTP Handoff Verification:** Each delivery generates a 6-digit `otpCode` and `qrToken`; confirming delivery requires matching OTP or QR token.
- **Post-Confirmation Side Effects:** Deducts inventory `quantity` and `reservedQty`, increments shelter `EmergencyRequest.fulfilledQty` and updates request status, increments volunteer `completedDeliveries`, and frees volunteer availability.

### 4.10 Live Notifications (`src/services/notifications.ts`, `src/components/NotificationBell.tsx`)
- **Event Triggers:** Notifies volunteers on delivery assignment, alerts admins on `Critical` shelter requests, and notifies shelters/admins on pickup, transit, and delivery confirmation.
- **Notification Bell Drawer:** Displays unread count badge, audience filters (`All`, `Admin`, `Volunteer`, `Shelter`), and mark-read / mark-all-read controls.

### 4.11 Analytics & Impact Dashboard (`src/pages/Analytics.tsx`)
- **Impact Metrics:** Displays total donations received (current stock + delivered units), resources distributed, pending shelter requirements, and delivery completion / fulfilment success rates.
- **Visual Breakdowns:** Collection centre inventory bars, urgency-weighted pending demand bars, volunteer activity leaderboard, and delivery pipeline counts.

### 4.12 Authentication, Role-Based Access & AWS Amplify Gen 2 (`src/context/AuthContext.tsx`, `src/pages/Login.tsx`, `src/pages/Settings.tsx`, `amplify/`)
- **Role-Based Access Control (RBAC):** Supports `Admin`, `Shelter`, and `Volunteer` roles with filtered sidebar navigation, route guards in `src/App.tsx`, and quick role switching in Settings / Login.
- **AWS Amplify Gen 2 Backend (`amplify/`):** Scaffolded `auth/resource.ts` (Cognito groups), `data/resource.ts` (DynamoDB models + group auth), `functions/reserve-inventory/` & `functions/confirm-delivery/` (atomic DynamoDB `TransactWriteCommand` Lambdas), `backend.ts`, and `amplify.yml` for Amplify Hosting.

## 5. Known Gaps & Suggested Next Steps

1. **AWS Deployment:** Install AWS CLI, configure AWS credentials, install `@aws-amplify/backend` / `aws-amplify` / `@aws-sdk/client-dynamodb` / `@aws-sdk/lib-dynamodb`, and run `npx ampx sandbox` to deploy Cognito, DynamoDB, and Lambda functions.
2. **Cleanup:** Remove unused `src/App.css`, `src/components/ComingSoon.tsx`, and template assets in `src/assets/` if no longer needed.

---

## 6. Activity Log

> **Instructions for future agents:** Append a new entry at the top of this log (newest first) whenever you implement features, fix bugs, refactor code, or change dependencies. Also update Sections 2–5 above if the architecture, files, or implemented features change.

### 2026-12-21 — GitHub Pages Deployment Setup & Fixes
- **Summary:** Fixed `base: './'` placement in `vite.config.ts`, added missing template-literal backticks around `HERO_PHOTO_URL` in `src/pages/Login.tsx`, switched `BrowserRouter` to `HashRouter` in `src/main.tsx` for reliable GitHub Pages route refreshes, and created `.github/workflows/deploy.yml` for automated GitHub Pages deployment.
- **Created:** `.github/workflows/deploy.yml`.
- **Modified:** `vite.config.ts`, `src/pages/Login.tsx`, `src/main.tsx`.

### 2026-12-20 — Landing Banner Photo & Tagline Update
- **Summary:** Replaced the landing page Unsplash photo with the user-uploaded photo (`public/nivara-hero.jpg`), removed the green tint/overlay in favour of a minimal neutral edge scrim so the image keeps its natural colors, and updated the tagline to `Connecting resources, delivering Hope.`.
- **Created:** `public/nivara-hero.jpg`.
- **Modified:** `src/pages/Login.tsx`, `index.html`, `src/pages/Dashboard.tsx`.

### 2026-12-20 — UX Polish: Role-Scoped Controls, Sample Data, Colourful Analytics & Theme
- **Summary:** Applied all 10 UX/data refinements: hid Add Request/Register Volunteer/Volunteer Sign-In buttons from Collection Centre & Volunteer roles, hid Add Donation from Volunteers/Donors, added Past Deliveries button, seeded rich sample data for Deliveries (all 4 statuses), Open Volunteer Jobs, Reservations, and role-scoped Notifications, fixed `NotificationBell` to show only role-relevant alerts, removed `Demo Fallback` badge, and upgraded Analytics & global theme with vibrant gradients and charts (SVG Donut chart, Delivery Pipeline bars, Volunteer Leaderboard).
- **Modified:**
  - `src/types/domain.ts`, `src/services/storage.ts` — Added `Collection Centre` & `Donor` notification audiences, seeded sample deliveries/open jobs/reservations/notifications (bumped keys to `_v2` so changes appear immediately).
  - `src/components/NotificationBell.tsx` — Scoped notifications strictly by active user role (Admin sees all with filter pills).
  - `src/pages/Requests.tsx`, `src/pages/Inventory.tsx`, `src/pages/Volunteers.tsx`, `src/pages/Deliveries.tsx`, `src/App.tsx`.
  - `src/pages/Analytics.tsx`, `src/index.css`.

### 2026-12-20 — AWS Hosting Config, API Client Completion & Readiness Audit
- **Summary:** Updated `amplify.yml` to deploy the Vite frontend cleanly to AWS Amplify Hosting (matching the AWS SAM backend in `infrastructure/template.yaml`), completed `inventory` and `request` CRUD methods in `src/services/api.ts`, and audited AWS CLI / SAM / `.env` readiness.
- **Modified:**
  - `amplify.yml` — Removed obsolete `ampx pipeline-deploy` command; configured Vite `npm ci` + `npm run build` with `dist` artifacts.
  - `src/services/api.ts` — Added `updateInventory`, `deleteInventory`, `createRequest`, and `updateRequest`.

### 2026-12-20 — Admin Analytics (Time/Location Filters), Emergency Mode & Future Needs Prediction
- **Summary:** Upgraded `src/pages/Analytics.tsx` with full time filters (`Today`, `Yesterday`, `This Week`, `Prev Week`, `This Month`, `Prev Month`, `This Year`, `Custom Range`), location filters (`State`, `District`), RequestMatch overview table, Emergency Mode toggle switch, and an interactive **Future Needs Prediction** module using transparent baseline forecasting (`src/services/futureNeeds.ts`) with simulated weather inputs, shortage warnings, and alert dispatch.
- **Created:**
  - `src/services/futureNeeds.ts` — Transparent baseline demand & shortage forecasting engine (explicitly labelled simulated forecast, not live weather API or trained ML).
- **Modified:**
  - `src/pages/Analytics.tsx` — Rebuilt with time/location filters, RequestMatch overview, Emergency Mode toggle, and Future Needs module.

### 2026-12-20 — RescueMatch Distance Scoring, Reservations Lambda & 70 vs 70 Demo
- **Summary:** Added real Haversine distance (km) to RescueMatch scoring & explanations, added `pickedUpQty`/`deliveredQty` independent stock buckets, implemented `backend/src/handlers/reservations.ts` (DynamoDB `TransactWriteCommand` with `ConditionExpression`, idempotency key, TTL expiry, and `/pickup` transition), wired `ReservationsTable` + `ReservationsFunction` in AWS SAM, and added an interactive **70 vs 70 Simultaneous Claim Demo** + **4-Bucket Stock Breakdown** to `src/pages/Reservations.tsx`.
- **Created:**
  - `backend/src/handlers/reservations.ts` — Conflict-free atomic reservation Lambda with TTL & idempotency.
- **Modified:**
  - `src/types/domain.ts`, `src/services/rescueMatch.ts`, `src/pages/Reservations.tsx`, `infrastructure/template.yaml`.

### 2026-12-20 — Nearby Discovery Map Refinement (Leaflet + OpenStreetMap)
- **Summary:** Upgraded `LiveOperationsMap.tsx` to honestly label static sample coordinates (`Last Reported / Demo Snapshot` instead of pretending they are live GPS), added location/city filters, role-relevant default layers, explicit user-consented browser geolocation with manual city fallback, urgent request layer, and last-reported volunteer timestamps.
- **Modified:**
  - `src/types/domain.ts`, `src/services/storage.ts` — Added `lastLocationUpdatedAt` timestamps to volunteers.
  - `src/components/LiveOperationsMap.tsx` — Rebuilt with location filter, `Use My Location` consent GPS + manual fallback, role-aware layers, urgent request markers, and detailed popups with honest timestamps.

### 2026-12-20 — Full-Stack AWS SAM + Lambda + DynamoDB Backend & API Client
- **Summary:** Implemented clean separation of `shared/`, `backend/` (Node.js + TypeScript AWS Lambda handlers with Cognito JWT RBAC & atomic DynamoDB operations), `infrastructure/template.yaml` (AWS SAM provisioning Cognito 5 groups, HTTP API Gateway, DynamoDB tables, least-privilege Lambdas), and `src/services/api.ts` connecting frontend workflows with an explicit `AWS API Live` vs `Demo Fallback` badge.
- **Created:**
  - `shared/types.ts` — Shared request/response & entity types across frontend and backend.
  - `backend/package.json`, `backend/tsconfig.json`, `backend/src/lib/auth.ts`, `backend/src/lib/dynamo.ts`.
  - `backend/src/handlers/inventory.ts`, `requests.ts`, `jobs.ts`, `donations.ts` — Role-enforced Lambda handlers with atomic `TransactWriteCommand` & `ConditionExpression` conflict prevention.
  - `infrastructure/template.yaml` — Complete AWS SAM infrastructure template.
  - `src/services/api.ts`, `.env.example` — Typed API client with JWT auth header and labelled fallback.
- **Modified:**
  - `src/App.tsx` — Added transparent `AWS API Live` / `Demo Fallback` status badge in Command Bar.
  - `src/pages/volunteer/VolunteerJobs.tsx` — Wired `acceptJob` through `nivaraApi`.
  - `eslint.config.js` — Added `'backend'` to `globalIgnores`.

### 2026-12-20 — Phase 2: Role-Specific Dashboards, Navigation & Route Guards (5 Roles)
- **Summary:** Implemented distinct role-specific sidebar menus, home dashboards, and route guards for all five Nivara roles (`Volunteer`, `Collection Centre`, `Shelter`, `Donor`, `Admin`) with clearly labelled demo/sandbox data.
- **Created:**
  - `src/pages/dashboards/RoleDashboard.tsx` — Tailored overview dashboards for Volunteer (online/offline toggle + vehicle selector + active delivery), Collection Centre (category stock breakdown + map), Shelter, Donor, and Admin.
  - `src/pages/shared/CentreDirectory.tsx` — Collection Centre Directory with distance calculation and category stock.
  - `src/pages/shared/LiveMapPage.tsx` — Dedicated full-screen Live Delivery & Nearby Network Map.
  - `src/pages/donor/DonorDonate.tsx` — Sandbox donation flow with receipts & history (clearly labelled no real payment).
  - `src/pages/donor/ShelterNeeds.tsx` — Read-only shelter needs list for Donors.
  - `src/pages/shelter/FutureReservations.tsx` — 5-day future resource reservation holds (unconfirmed holds marked non-guaranteed).
  - `src/pages/volunteer/VolunteerJobs.tsx` — Unassigned delivery jobs with single-claim conflict guard.
- **Modified:**
  - `src/types/domain.ts`, `src/services/storage.ts` — Added `Food`/`Medicine` categories, `DonorDonation`, `FutureReservation`, and `emergencyMode` persistence.
  - `src/context/AuthContext.tsx` — Updated `ROLE_ALLOWED_ROUTES` for all 5 roles and new routes.
  - `src/pages/Dashboard.tsx` — Added Admin Emergency Mode toggle and system-wide centre/volunteer/donor metrics.
  - `src/App.tsx` — Replaced static menu with `getMenuForRole(user.role)` and strict `<Navigate>` route guards.

### 2026-12-20 — Nivara Rebrand & Phase 1: Landing Page, Branding & Five-Role Auth
- **Summary:** Rebranded the application to **NIVARA** ("Connecting resources and delivering hope."), added a custom geometric `NivaraLogo`, built a split-screen humanitarian landing & authentication page with switchable Login / Create Account panels, and expanded `AuthContext` to the exact five roles (`Collection Centre`, `Shelter`, `Volunteer`, `Donor`, `Admin`) with role-specific registration fields and restricted Admin invite-code registration.
- **Created:**
  - `src/components/NivaraLogo.tsx` — Custom human-centred geometric SVG logo & wordmark.
- **Modified:**
  - `index.html` — Updated title to `NIVARA — Connecting resources and delivering hope.`.
  - `src/context/AuthContext.tsx` — Expanded to 5 roles, added `registerAccount` / `loginWithCredentials` (development-only local auth mode ready for Cognito), demo accounts for all 5 roles, restricted Admin registration guard, and default unauthenticated landing behavior.
  - `src/pages/Login.tsx` — Built split-screen landing hero + switchable Login / Create Account auth card with role-specific fields, geolocation helper, and quick dev sign-in.
  - `src/App.tsx` — Replaced sidebar brand header with `<NivaraLogo />`.
  - `src/pages/Settings.tsx` — Updated role switcher and permission matrix to display all 5 roles.

### 2026-12-18 — UI Refinement & Interactive Live Operations Map (Leaflet)
- **Summary:** Upgraded the visual design system (gradient sidebar, elevated KPI cards, global Command Topbar with live network status & notifications) and added a free open-source Leaflet map (`LiveOperationsMap`) showing collection centres, urgency-coded shelters, volunteer locations, and real-time moving delivery personnel across Dashboard, Shelters, Volunteers, Deliveries, and RescueMatch.
- **Created:**
  - `src/services/geo.ts` — Coordinate resolution, curved route interpolation, Haversine distance, and ETA calculations.
  - `src/components/LiveOperationsMap.tsx` — Reusable interactive Leaflet map with layer toggles, live GPS animation, and route preview.
- **Modified:**
  - `package.json` — Added `leaflet` and `@types/leaflet`.
  - `src/types/domain.ts`, `src/services/storage.ts` — Added `GeoPoint` and `lat`/`lng` coordinates for shelters & volunteers.
  - `src/index.css` — Upgraded sidebar, welcome banner, stat cards, and added custom Leaflet marker/pulse styles.
  - `src/App.tsx` — Added global Command Topbar (`Network Live`, role badge, `<NotificationBell />`).
  - `src/pages/Dashboard.tsx`, `src/pages/Shelters.tsx`, `src/pages/Deliveries.tsx`, `src/pages/Volunteers.tsx`, `src/pages/RescueMatch.tsx` — Integrated `LiveOperationsMap`.

### 2026-12-17 — Phase 9: Analytics & Impact Dashboard & Phase 10: Auth, RBAC & AWS Amplify Gen 2
- **Summary:** Implemented the Analytics & Impact Dashboard, Role-Based Access Control (`Admin`, `Shelter`, `Volunteer`) with Login & Settings pages, and scaffolded the AWS Amplify Gen 2 backend (Cognito, DynamoDB, Lambda, Amplify Hosting).
- **Created:**
  - `src/pages/Analytics.tsx` — Analytics & Impact Dashboard (`/analytics`).
  - `src/context/AuthContext.tsx` — Role-based auth context and route permission matrix.
  - `src/pages/Login.tsx` — Sign-in page with Cognito-ready form and quick demo role accounts.
  - `src/pages/Settings.tsx` — Active session, role switcher, permission matrix, and AWS stack overview (`/settings`).
  - `amplify/backend.ts`, `amplify/auth/resource.ts`, `amplify/data/resource.ts`, `amplify/functions/reserve-inventory/*`, `amplify/functions/confirm-delivery/*`, `amplify.yml`.
- **Modified:**
  - `src/main.tsx` — Wrapped app in `<AuthProvider>`.
  - `src/App.tsx` — Added role-filtered sidebar, route guards, `/analytics`, `/settings`, and sign-out button.
  - `eslint.config.js` — Added `'amplify'` to `globalIgnores`.

### 2026-12-17 — Phase 7: Delivery Management (QR/OTP) & Phase 8: Live Notifications
- **Summary:** Implemented Delivery Management with volunteer assignment, status progression, QR/OTP handoff verification (updating inventory & shelter fulfilment), and Live Notifications with a Topbar Bell Drawer.
- **Created:**
  - `src/pages/Deliveries.tsx` — Delivery Management & QR/OTP verification modal (`/deliveries`).
  - `src/services/notifications.ts` — Event-driven notification service.
  - `src/components/NotificationBell.tsx` — Live notification bell & filterable drawer.
- **Modified:**
  - `src/types/domain.ts` — Added `otpCode`, `qrToken`, `deliveredAt` to `DeliveryAssignment`, plus `AppNotification` & `NotificationAudience`.
  - `src/services/storage.ts` — Added `NOTIFICATIONS` persistence and OTP/QR on seeded assignment.
  - `src/services/reservation.ts` — Generated OTP/QR on new assignments and pushed volunteer assignment notifications.
  - `src/pages/Requests.tsx` — Pushed admin alerts on new `Critical` shelter requests.
  - `src/pages/Dashboard.tsx` — Added `<NotificationBell />` and live completed deliveries KPI.
  - `src/App.tsx` — Wired `/deliveries` route.

### 2026-12-17 — Phase 5: Conflict-Free Reservation & Phase 6: Dynamic Reallocation
- **Summary:** Implemented atomic inventory reservation with TTL expiry and idempotency keys, plus dynamic reallocation scanning for uncommitted holds and admin-approved in-transit redirects.
- **Created:**
  - `src/services/reservation.ts` — Atomic reservation, TTL expiry sweep, idempotency, release, and commit functions.
  - `src/services/reallocation.ts` — Dynamic reallocation scanner and explicit transit redirect approval.
  - `src/pages/Reservations.tsx` — Stock Reservations & Dynamic Reallocation Advisor UI (`/reservations`).
- **Modified:**
  - `src/types/domain.ts` — Added `ReservationStatus`, `InventoryReservation`, `ReallocationRecommendation`.
  - `src/services/storage.ts` — Added `RESERVATIONS` persistence.
  - `src/pages/RescueMatch.tsx` — Wired allocation button to `reserveInventoryAtomically`.
  - `src/pages/Inventory.tsx` — Updated table to show available vs. reserved stock.
  - `src/App.tsx` — Added `/reservations` route and sidebar link.

### 2026-12-17 — Phase 3: Volunteer Management & Phase 4: RescueMatch
- **Summary:** Implemented Volunteer Management (registration, local sign-in preview, availability, assigned pickups/deliveries) and RescueMatch intelligent resource allocation with composite scoring and capped stock reservation.
- **Created:**
  - `src/pages/Volunteers.tsx` — Volunteer Management page (`/volunteers`).
  - `src/services/rescueMatch.ts` — Scoring and capped allocation engine.
  - `src/pages/RescueMatch.tsx` — RescueMatch recommendations and reservation UI (`/rescuematch`).
- **Modified:**
  - `src/types/domain.ts` — Added `Volunteer`, `VolunteerAvailability`, `VehicleType`, `DeliveryAssignment`, `AssignmentStatus`.
  - `src/services/storage.ts` — Added `VOLUNTEERS` and `ASSIGNMENTS` persistence with seeded data.
  - `src/pages/Dashboard.tsx` — Wired Volunteers KPI to live `storage.getVolunteers().length`.
  - `src/App.tsx` — Wired `/volunteers` and `/rescuematch` routes.

### 2026-12-17 — Phase 2: Emergency Request Management
- **Summary:** Implemented Emergency Request Management with full create/update/cancel/reopen lifecycle, urgency & deadline tracking, and live synchronization with Shelters and Dashboard.
- **Created:**
  - `src/pages/Requests.tsx` — Emergency Request Management page (`/requests`).
- **Modified:**
  - `src/types/domain.ts` — Added `UrgencyLevel`, `RequestStatus`, and `EmergencyRequest`.
  - `src/services/storage.ts` — Added `REQUESTS` persistence and default seeded requests.
  - `src/pages/Shelters.tsx` — Wired shelter-wise requirements panel to live `EmergencyRequest` records.
  - `src/pages/Dashboard.tsx` — Wired Urgent Shelter Requests panel to live `EmergencyRequest` records.
  - `src/App.tsx` — Added `/requests` route and `Requests` sidebar link.

### 2026-12-17 — Foundation (Tailwind CSS + Router) & Phase 1: Shelter Management
- **Summary:** Installed Tailwind CSS v4 (`@tailwindcss/vite`), wired `react-router-dom` across the sidebar and routes, added `localStorage` persistence, and implemented Phase 1 (Shelter Management).
- **Created:**
  - `src/types/domain.ts` — Shared `InventoryItem`, `Shelter`, and `ShelterRequirement` types.
  - `src/services/storage.ts` — `localStorage`-backed persistence for inventory and shelters.
  - `src/pages/Dashboard.tsx` — Extracted Dashboard view wired to live inventory and shelter data.
  - `src/pages/Shelters.tsx` — Full Shelter Management UI (register/edit/delete shelters, contact details, search/status filter, shelter-wise requirements side panel).
  - `src/components/ComingSoon.tsx` — Placeholder page for upcoming phases.
- **Modified:**
  - `vite.config.ts`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/pages/Inventory.tsx`, `package.json`.

### 2026-12-17 — Initial Project Documentation & Agent Rules
- **Summary:** Audited the entire `blanket-run` codebase to establish a baseline reference for AI coding agents.
- **Created:**
  - `PROJECT_ACTIVITY.md` — Documented current tech stack, file structure, Dashboard view, Inventory Management CRUD/search implementation, CSS design system, and known gaps.
  - `AGENTS.md` — Added workspace rule requiring coding agents to read `PROJECT_ACTIVITY.md` at the start of a session and update it after making changes.
