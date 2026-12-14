# OpsDesk – Incident & Change Management Platform

OpsDesk is a full-stack MERN (MongoDB, Express.js, React, Node.js) IT operations management platform built for reporting, tracking, and resolving operational incidents, governing software change requests, managing role-based user access, and inspecting immutable audit trails.

---

## 1. Project Overview

### Problem Statement
IT operations and engineering teams often rely on fragmented spreadsheets, chat messages, or email threads to handle service incidents and production change approvals. Without structured lifecycle controls, separation of duties, and traceable audit trails, teams face missed escalations, unreviewed changes, and limited operational visibility.

### Purpose & Target Users
OpsDesk centralizes incident response and change governance behind a backend-enforced role-based access control (RBAC) model for three primary roles:
- **Developers:** Report incidents, work on and resolve assigned incidents, collaborate via comments, submit change requests, and manage their own profile.
- **Managers:** Oversee all incidents and change requests, assign incidents to Developers, review and approve/reject change requests from other users, view operational dashboards, and inspect the user directory.
- **Admins:** Hold full operational oversight plus exclusive access to role assignment (`Admin` / `Manager` / `Developer`) and read-only compliance audit logs.

### Main Objectives
- Enforce authentication, authorization, lifecycle transitions, and audit logging on the backend as the single source of truth.
- Provide a clean, responsive React workspace with role-appropriate navigation and explicit loading, empty, error, and retry states.
- Verify behavior with real MongoDB-backed automated test suites (Jest + Supertest on the backend; Vitest + React Testing Library against the Express API on the frontend).

> **Scope note:** OpsDesk is an incident and change governance platform. It does **not** perform automated infrastructure provisioning or server deployments.

---

## 2. Features

### Authentication & Session Management
- Public registration (`POST /api/v1/auth/register`) that always creates `Developer` accounts and hashes passwords with `bcrypt`.
- Rate-limited login (`POST /api/v1/auth/login`) returning a signed JWT access token and safe user object (`passwordHash` excluded).
- Session restoration on page load via `GET /api/v1/auth/me` using `sessionStorage` (`opsdesk.accessToken`), automatic logout/redirect on invalid or expired tokens, and explicit sign-out.

### Dashboard (`/`)
- Available to **Admin** and **Manager** users (`Developer` users see a clear restricted-access view; the API enforces `403`).
- Displays incident KPI cards (total, open, in progress, resolved, critical severity) and change-request KPI cards (total, pending).
- Visualizes incident severity, incident status, and change-request status distributions via Recharts, calculated in MongoDB via `$facet` aggregation.

### Incident Management (`/incidents`, `/incidents/:incidentId`)
- Create incidents with title, description, severity (`Critical`, `High`, `Medium`, `Low`), priority, and category.
- Paginated listing with server-side search (title/description), filters (`status`, `severity`, `priority`), and role-scoped visibility (`Developer` sees reported or assigned incidents; `Manager`/`Admin` see all).
- Incident detail view supporting permitted field edits, Manager/Admin assignment to existing `Developer` accounts, chronological comments, and strict status progression:
  `Open → Assigned → In Progress → Resolved → Closed`
- Resolving an incident requires non-empty `resolutionDetails`, and only `Resolved` incidents can be `Closed`.

### Change Management (`/changes`, `/changes/:changeId`)
- Submit change requests with title, description, reason, risk assessment, implementation plan, rollback plan, and planned implementation date.
- Status filter (`Submitted`, `Under Review`, `Approved`, `Rejected`) and pagination.
- Detail view displaying all plans, planned date, and chronological review history.
- Manager/Admin review workflow (`Submitted → Under Review → Approved | Rejected`) with mandatory `rejectionReason` when rejecting and backend/UI prevention of requester self-review.

### User Management (`/users`, `/users/:userId`)
- User directory (`Admin` and `Manager`) with pagination (`20` per page) and client-side search (name/email) and role filtering on the currently loaded page. *(See [Known Limitations](#12-known-limitations).)*
- User detail view showing safe account metadata (`_id`, `name`, `email`, `role`, `createdAt`, `updatedAt`).
- **Admin** role assignment (`Admin`, `Manager`, `Developer`) for other users, with self-role change blocked (`403`).
- Own-profile editing (`name` and `email`) for the signed-in user, synced immediately into the active session.

### Audit Logs (`/audit-logs`)
- **Admin-only**, strictly read-only event stream (`Manager` and `Developer` receive `403` from the API and a restricted view in the UI).
- Server-backed filtering by `action`, `entityType` (`User`, `Incident`, `ChangeRequest`), `actor`, `entityId`, and `from`/`to` date range, plus pagination.
- Expandable read-only metadata view displaying audit event ID, actor ID, entity ID, timestamp, and formatted `details` JSON.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, Tailwind CSS 3, React Router 7, Axios, Recharts, Lucide React |
| **Backend** | Node.js (>= 20.19.0), Express 5, Helmet, CORS, `express-rate-limit` |
| **Database & ODM** | MongoDB (Atlas / Replica Set), Mongoose 9 (with multi-document transactions & aggregation pipelines) |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), `bcrypt` password hashing, `dotenv` |
| **Validation** | Zod 4 |
| **Testing** | Backend: Jest 30, Supertest 7, `mongodb-memory-server` 10 · Frontend: Vitest 3, React Testing Library 16, `@testing-library/user-event`, `jsdom` |

---

## 4. Architecture

- **Frontend (`client/src/`):** React SPA bootstrapped by Vite. `api/client.js` configures an Axios instance pointing to `VITE_API_BASE_URL` (defaulting to `/api/v1`), attaches `Authorization: Bearer <token>` from `sessionStorage`, and broadcasts an invalid-session event on non-auth `401` responses. `AuthContext` manages login, sign-out, session restoration, and profile updates; `ProtectedRoute` and `PublicOnlyRoute` guard navigation, while pages reuse Tailwind UI conventions and centralize error parsing in `utils/apiError.js`.
- **Backend (`server/src/`):** Layered Express architecture (`Routes → Middleware → Controllers → Services → Models → MongoDB`).
  - `server.js` validates environment configuration (`config/env.js`) and connects to MongoDB (`config/database.js`) before binding the HTTP port.
  - `app.js` registers `helmet`, `cors`, JSON body parsing (`1mb`), `/api/v1` rate limiting, health checks, feature routers, `notFoundHandler`, and `errorHandler`.
  - `middleware/authenticate.js` verifies JWTs and reloads the current user from MongoDB on every request so role updates take effect immediately; `middleware/authorizeRoles.js` enforces RBAC; `middleware/validate.js` validates `body`, `params`, and `query` with Zod into `req.validated`.
  - Services pair domain mutations (`User`, `Incident`, `ChangeRequest`) with `AuditLog` writes inside Mongoose transactions (`session.withTransaction`). `AuditLog` schemas also include pre-hooks blocking update/delete queries.

```mermaid
flowchart LR
  Browser["React SPA (Vite + Tailwind)"] -->|"Axios + Bearer JWT"| Express["Express API (/api/v1)"]
  Express -->|"Helmet, CORS, Rate Limit"| Router["Feature Routes + Zod Validation"]
  Router -->|"authenticate & authorizeRoles"| Controllers["Controllers"]
  Controllers --> Services["Domain Services + Transactions"]
  Services --> Models["Mongoose Models (User, Incident, ChangeRequest, AuditLog)"]
  Models --> MongoDB[("MongoDB Atlas / Replica Set")]
```

---

## 5. Project Structure

```text
Operation_Desk/
├── client/                         # React + Vite frontend
│   ├── src/
│   │   ├── api/                    # Axios client and domain API wrappers (auth, dashboard, incidents, changes, users, auditLogs)
│   │   ├── components/             # Reusable dashboard cards and skeleton loaders
│   │   ├── context/                # AuthContext provider and hook
│   │   ├── layouts/                # AppLayout (role-aware sidebar) and AuthLayout
│   │   ├── pages/                  # Login, Register, Dashboard, Incidents, Changes, Users, AuditLogs pages
│   │   ├── routes/                 # ProtectedRoute and PublicOnlyRoute wrappers
│   │   ├── test/                   # Vitest integration suite against the Express API + setup
│   │   └── utils/                  # API error formatting helper
│   ├── .env.example                # Frontend environment variable template
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json                 # SPA rewrite rules for React Router deep links
│   └── vite.config.js
├── docs/                           # Architecture, API, DB, authorization, testing, and AI usage docs
├── postman/                        # Postman v2.1 collection and local environment template
├── screenshots/                    # Application screenshots for documentation
├── scripts/
│   └── promoteAdmin.js             # One-time CLI script to promote the initial Admin
├── server/
│   ├── src/
│   │   ├── config/                 # env.js (Zod env validation) and database.js
│   │   ├── controllers/            # Request handlers for auth, users, incidents, changes, audit, dashboard
│   │   ├── middleware/             # authenticate, authorizeRoles, validate, errorHandler
│   │   ├── models/                 # User, AdminBootstrap, Incident, IncidentComment, ChangeRequest, AuditLog
│   │   ├── routes/                 # Express routers mounted under /api/v1
│   │   ├── services/               # Transactional business logic, audit writers, and dashboard aggregations
│   │   ├── utils/                  # AppError class
│   │   ├── app.js                  # Express app factory
│   │   └── server.js               # Database startup + HTTP listener
│   ├── tests/                      # Jest + Supertest + mongodb-memory-server test suites
│   └── .env.example                # Backend environment variable template
├── .gitignore
└── package.json                    # Root scripts and backend dependencies
```

---

## 6. Installation and Setup

### Prerequisites
- **Node.js** `20.19.0` or later (verified on `v25.2.1`)
- **npm**
- **MongoDB Atlas** cluster (or a local MongoDB **replica set**, required for multi-document transactions)

### 1. Clone the Repository
```powershell
git clone <your-repository-url>
cd Operation_Desk
```

### 2. Install Dependencies
Install root/backend dependencies and frontend dependencies:
```powershell
npm install
npm install --prefix client
```
*(Note: On Windows, `client/package.json` includes an `overrides` entry pinning `vite` to `@rollup/wasm-node@4.34.9` to avoid native Rollup binary blocks under Windows Application Control.)*

### 3. Configure Environment Variables

Create the backend `.env` file from [server/.env.example](server/.env.example):
```powershell
Copy-Item server/.env.example server/.env
```
Update `server/.env` with your own values (never commit `.env` files):
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority&appName=OperationDesk
JWT_ACCESS_SECRET=<replace-with-a-random-secret-at-least-32-characters>
JWT_ACCESS_EXPIRES_IN=1h
CLIENT_URL=http://localhost:5173
```

Create the frontend `.env` file from [client/.env.example](client/.env.example):
```powershell
Copy-Item client/.env.example client/.env
```
`client/.env` contains:
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

### 4. Configure MongoDB
- Create a MongoDB Atlas cluster and database user, and add your development machine's IP address in **Atlas Network Access**.
- Ensure `MONGODB_URI` uses `mongodb://` or `mongodb+srv://` and points to a replica set (Atlas provides this automatically).

### 5. Start the Application
Run the backend and frontend in separate terminals from the repository root:

- **Backend (port `5000`):**
  ```powershell
  npm run dev
  ```
  *(Or `npm start` for production mode without `nodemon`.)*
- **Frontend (port `5173`):**
  ```powershell
  npm run dev --prefix client
  ```

### 6. Access the Application
- Frontend UI: `http://localhost:5173`
- Backend Health Check: `http://localhost:5000/api/v1/health`
- Database Health Check: `http://localhost:5000/api/v1/health/db`

---

## 7. Admin Setup

Public registration (`POST /api/v1/auth/register` or `/register` in the UI) always creates a **Developer** account.

1. Register an account for your initial administrator (via the UI or `POST /api/v1/auth/register`).
2. Promote that account once from the repository root using [scripts/promoteAdmin.js](scripts/promoteAdmin.js):
   ```powershell
   node scripts/promoteAdmin.js admin@example.com
   ```
   This script reads `server/.env`, connects to MongoDB, writes a unique `AdminBootstrap` record, promotes the specified user to `Admin`, and records an `INITIAL_ADMIN_PROMOTED` audit event. It refuses subsequent runs or runs when an Admin already exists.
3. **Assigning Managers and additional Admins:** Sign in as the Admin, open **Users** (`/users`), select a target user, and update their role (`Admin`, `Manager`, or `Developer`) on `/users/:userId`.

---

## 8. API Overview

All routes are mounted under `/api/v1` (see [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) and [postman/Operation_Desk.postman_collection.json](postman/Operation_Desk.postman_collection.json) for full request/response details):

| Group | Method & Path | Purpose |
|---|---|---|
| **Health** | `GET /api/v1/health` | API liveness check |
| | `GET /api/v1/health/db` | MongoDB connection status (`200` connected / `503` disconnected) |
| **Auth** | `POST /api/v1/auth/register` | Register a new `Developer` account |
| | `POST /api/v1/auth/login` | Authenticate credentials and issue JWT (rate-limited: 10 req / 15 min) |
| | `GET /api/v1/auth/me` | Get authenticated user's profile |
| **Users** | `GET /api/v1/users` | Paginated user directory (`page`, `limit` ≤ 100) |
| | `GET /api/v1/users/:id` | Get user details by ObjectId |
| | `PATCH /api/v1/users/:id` | Update own `name` and/or `email` |
| | `PATCH /api/v1/users/:id/role` | Change another user's role (`Admin` only) |
| **Incidents** | `POST /api/v1/incidents` | Create an incident |
| | `GET /api/v1/incidents` | List incidents with `page`, `limit`, `search`, `status`, `severity`, `priority`, `assignedTo` |
| | `GET /api/v1/incidents/:id` | Get incident by ObjectId or reference (`INC-...`) |
| | `PATCH /api/v1/incidents/:id` | Update incident fields |
| | `PATCH /api/v1/incidents/:id/assign` | Assign incident to a `Developer` (sets status to `Assigned`) |
| | `PATCH /api/v1/incidents/:id/status` | Transition status (`Open → Assigned → In Progress → Resolved → Closed`) |
| | `GET /api/v1/incidents/:id/comments` | List incident comments |
| | `POST /api/v1/incidents/:id/comments` | Add a comment to an incident |
| **Changes** | `POST /api/v1/changes` | Submit a change request |
| | `GET /api/v1/changes` | List change requests with `page`, `limit`, `status` |
| | `GET /api/v1/changes/:id` | Get change request by ObjectId or reference (`CHG-...`) |
| | `GET /api/v1/changes/:id/history` | Get chronological review history |
| | `PATCH /api/v1/changes/:id/review` | Transition `Submitted → Under Review → Approved | Rejected` |
| **Audit** | `GET /api/v1/audit-logs` | Paginated audit logs with `action`, `entityType`, `actor`, `entityId`, `from`, `to` |
| **Dashboard** | `GET /api/v1/dashboard/summary` | Aggregated incident & change metrics and distributions |

---

## 9. Role Permissions

Permissions are enforced on the backend (see [docs/AUTHORIZATION_MATRIX.md](docs/AUTHORIZATION_MATRIX.md)):

| Capability | Admin | Manager | Developer |
|---|---|---|---|
| Register / Login / Get own `/me` profile | Yes | Yes | Yes |
| View dashboard summary (`/dashboard/summary`) | Yes | Yes | No (`403`) |
| List user directory (`GET /users`) | Yes | Yes | No (`403`) |
| View user profile (`GET /users/:id`) | Any user | Any user | Own profile only |
| Update own `name` / `email` (`PATCH /users/:id`) | Own only | Own only | Own only |
| Change another user's role (`PATCH /users/:id/role`) | Yes (cannot change own role) | No (`403`) | No (`403`) |
| Report an incident | Yes | Yes | Yes |
| View / comment on incidents | All | All | Reported or assigned only |
| Assign incident to a Developer | Yes | Yes | No (`403`) |
| Update incident fields / change status / resolve / close | All | All | Assigned incidents only |
| Submit a change request | Yes | Yes | Yes |
| View change requests & history | All | All | Own requests only |
| Review / approve / reject change requests | Others' requests only | Others' requests only | No (`403`) |
| Read audit logs (`GET /audit-logs`) | Yes | No (`403`) | No (`403`) |

---

## 10. Testing

### Backend Regression Suite
Runs all 12 Jest + Supertest suites against an in-memory MongoDB replica set (`mongodb-memory-server`), covering models, middleware, auth, users, incidents, changes, audit logs, dashboard aggregation, health endpoints, and Postman artifact validation:
```powershell
npm test
```

### Frontend Integration Suite
Runs Vitest + React Testing Library (`client/src/test/auth.integration.jsx`) against the real Express app (`createApp()`) and `mongodb-memory-server`, covering authentication, session restoration, dashboard, incidents, change requests, user management, and audit logs:
```powershell
npm run test:integration --prefix client
```

### Frontend Production Build
Builds the Vite production bundle in `client/dist/`:
```powershell
npm run build --prefix client
```

---

## 11. Screenshots

Actual captured application screenshots and architecture diagrams in `screenshots/`:

```text
screenshots/
├── Lobby.png
├── Dashboard.png
├── Incident_management.png
├── Change_Request.png
├── User_Promotion.png
├── Audit_log.png
├── Code0_serverWorkflow.png
├── Code0_ClientWorkflow.png
├── code0_Modelsfunction.png
├── Code0_Graph.png
└── Code0_gitTree.png
```

### Application Screens

| Screen | Preview |
|---|---|
| Login / Lobby | ![Login / Lobby](screenshots/Lobby.png) |
| Dashboard | ![Dashboard](screenshots/Dashboard.png) |
| Incident Management | ![Incident Management](screenshots/Incident_management.png) |
| Change Management | ![Change Management](screenshots/Change_Request.png) |
| User Management & Promotion | ![User Management & Promotion](screenshots/User_Promotion.png) |
| Audit Logs | ![Audit Logs](screenshots/Audit_log.png) |

### Architecture & Workflow Diagrams

| Diagram | Preview |
|---|---|
| Server Workflow | ![Server Workflow](screenshots/Code0_serverWorkflow.png) |
| Client Workflow | ![Client Workflow](screenshots/Code0_ClientWorkflow.png) |
| Models & Functions | ![Models and Functions](screenshots/code0_Modelsfunction.png) |
| Project Graph | ![Project Graph](screenshots/Code0_Graph.png) |
| Git Commit Tree | ![Git Tree](screenshots/Code0_gitTree.png) |

---

## 12. Known Limitations

- **User directory search & role filter scope:** `GET /api/v1/users` supports `page` and `limit` pagination only, so search and role filtering on `/users` operate client-side over the currently loaded page (`20` users per page).
- **No infrastructure automation:** Change management tracks plans and approvals only; no automated server provisioning or deployment occurs.
- **No account recovery or token refresh flows:** Password reset, email verification, refresh-token rotation, and user deletion/deactivation are not implemented.
- **Process-local rate limiting:** `express-rate-limit` stores counters in memory per Node.js process and is not shared across horizontally scaled instances.
- **Frontend bundle size advisory:** `vite build` produces a single JavaScript chunk (~881.59 kB) due to Recharts and Lucide bundling without route-level `React.lazy` splitting.
- **Audit immutability scope:** Append-only audit protections are enforced at the Express route and Mongoose middleware levels; direct database-admin access outside the application can still modify collections.
- **Development dependency advisories:** `npm audit` and `npm audit --prefix client` report advisories inside development/test packages (`jest`, `nodemon`, `mongodb-memory-server`, `vitest`), while `npm audit --omit=dev` and `npm audit --prefix client --omit=dev` report `0` production vulnerabilities.

---

## 13. Production Deployment (Vercel + Render + MongoDB Atlas)

This section describes manual production deployment using **MongoDB Atlas** (database), **Render** (Express API), and **Vercel** (React/Vite SPA).

> **Environment Variables vs. Local `.env` Files:**  
> Never commit `server/.env` or `client/.env` to Git. Locally, `server/src/config/env.js` loads `server/.env` via `dotenv`, and Vite reads `client/.env`. In production, configure all variables directly in the **Render** and **Vercel** dashboards—never bake secrets into source code or `client/` variables (`VITE_*` variables are embedded in the public browser bundle).

### A. MongoDB Atlas Setup
1. Sign in to MongoDB Atlas and create (or select) a cluster for production (Atlas clusters run as replica sets, which OpsDesk requires for Mongoose transactions).
2. Under **Database Access**, create a dedicated database user with a strong generated password and least-privilege role (**Read and write to any database** or scoped to your production database). Do not reuse personal or local dev credentials.
3. Under **Network Access**, allow connections from Render:
   - Either add Render's static outbound IP addresses (available on paid Render plans), or add `0.0.0.0/0` if using a Render plan with dynamic outbound IPs, relying on strong SCRAM credentials and TLS.
4. Click **Connect → Drivers (Node.js)** and copy the `mongodb+srv://` connection string, substituting your database user, URL-encoded password, and production database name (e.g., `operation_desk_prod`):
   ```text
   mongodb+srv://<db-user>:<url-encoded-password>@<cluster-host>/<database>?retryWrites=true&w=majority&appName=OperationDesk
   ```

### B. Render Backend Setup
> **Important Repository Structure Note:** Backend dependencies and the `start` script live in the **root** [package.json](package.json) (`"start": "node server/src/server.js"`), **not** inside `server/package.json`. Keep Render's **Root Directory** empty (repository root `.`) rather than `server`; setting `server` as the Root Directory will fail during `npm install` / `npm start`.

1. In Render, select **New + → Web Service** and connect your GitHub repository.
2. Configure service settings:
   - **Root Directory:** *(leave blank / repository root `.`)*
   - **Runtime:** `Node` (Node.js `>=20.19.0`, matching `engines.node` in [package.json](package.json))
   - **Build Command:** `npm install --omit=dev` (or `npm install`)
   - **Start Command:** `npm start` (runs `node server/src/server.js`)
   - **Health Check Path:** `/api/v1/health/db` (returns `200` `{"status":"connected"}` when MongoDB is connected, or `/api/v1/health` for basic liveness)
3. Verify `PORT` handling: [server/src/config/env.js](server/src/config/env.js) reads `process.env.PORT` (defaulting to `5000`), and [server/src/server.js](server/src/server.js) binds `app.listen(env.port)`, so Express automatically listens on Render's injected `PORT`.
4. Add Environment Variables in Render (exact names from [server/.env.example](server/.env.example) and [env.js](server/src/config/env.js)):
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = `<your-atlas-production-connection-string>`
   - `JWT_ACCESS_SECRET` = `<random-secret-at-least-32-characters>` (generate fresh for production; never reuse local secrets)
   - `JWT_ACCESS_EXPIRES_IN` = `1h`
   - `CLIENT_URL` = `http://localhost:5173` temporarily until Vercel gives you the live frontend URL (then update it to your exact `https://<your-app>.vercel.app` URL with **no trailing slash**, because [app.js](server/src/app.js) checks `origin === env.clientUrl`).
5. **Render Free Plan Considerations (if applicable):** Free-tier web services spin down after inactivity, causing a cold-start delay (typically 30–60 seconds) on the first request, and do not provide fixed outbound IPs for Atlas allowlisting. Also note `express-rate-limit` counters reset on service restarts.

### C. Vercel Frontend Setup
1. In Vercel, click **Add New… → Project** and import your GitHub repository.
2. Configure build settings:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable in Vercel (from [client/.env.example](client/.env.example) and [client/src/api/client.js](client/src/api/client.js)):
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api/v1` *(must include `/api/v1` and have no trailing slash)*.
4. **SPA Deep-Link Routing:** The frontend uses `BrowserRouter` ([client/src/main.jsx](client/src/main.jsx)). [client/vercel.json](client/vercel.json) is included so routes such as `/incidents`, `/changes/:changeId`, `/users`, and `/audit-logs` rewrite to `/index.html` instead of returning a `404` on page refresh.

### D. Recommended Deployment Order
1. **Configure MongoDB Atlas** (cluster, production database user, network access, copy connection string).
2. **Deploy the Backend on Render** with `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, and a temporary `CLIENT_URL`.
3. **Verify Backend Health** by opening `https://<your-render-service>.onrender.com/api/v1/health` (`{"status":"ok"}`) and `/api/v1/health/db` (`{"status":"connected"}`).
4. **Configure Frontend Environment Variable** (`VITE_API_BASE_URL`) in Vercel pointing to `https://<your-render-service>.onrender.com/api/v1`.
5. **Deploy the Frontend on Vercel** (`client` root directory, Vite preset).
6. **Update Backend CORS Origin** on Render by setting `CLIENT_URL` to your exact Vercel production URL (`https://<your-app>.vercel.app`, without a trailing slash).
7. **Redeploy / Restart the Render Service** so the updated `CLIENT_URL` takes effect.
8. **Verify the Complete Application** end-to-end (including promoting your initial production Admin via `node scripts/promoteAdmin.js <email>` pointed at the production database URI locally in a temporary shell session, or registering and promoting before opening access).

### E. Verifying Production Login & Main Workflows
1. Open your Vercel URL and confirm the login page loads; inspect DevTools **Network** to confirm API requests target `https://<your-render-service>.onrender.com/api/v1/...`.
2. Register an account, promote the initial Admin (using `scripts/promoteAdmin.js` once against the production `MONGODB_URI`), and create/promote Manager and Developer accounts via `/users`.
3. Verify login, browser refresh (`F5` session restoration via `/auth/me`), dashboard KPIs & charts (`/`), incident creation/assignment/resolution/comments (`/incidents`), change submission/review/rejection (`/changes`), user role updates (`/users`), and Admin-only audit logs (`/audit-logs`).
4. Test direct deep links (e.g., refresh `/incidents` and `/audit-logs`) to confirm `client/vercel.json` SPA rewrites work cleanly.

### F. Troubleshooting

| Issue | Likely Cause | Resolution |
|---|---|---|
| **CORS blocked in browser** | `CLIENT_URL` on Render does not exactly match the Vercel origin (e.g., extra trailing `/` or `http` vs `https`) | Set `CLIENT_URL` to the exact `https://<app>.vercel.app` origin without a trailing slash and restart/redeploy Render. |
| **Database connection fails on Render** | Wrong Atlas credentials, unencoded special characters in password, or Atlas Network Access blocking Render | URL-encode password characters, verify the DB user role, and update Atlas Network Access (`0.0.0.0/0` for dynamic Render IPs). |
| **Frontend requests hit Vercel domain (`/api/v1/...` 404)** | `VITE_API_BASE_URL` missing, missing `/api/v1` suffix, or added after build | Set `VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1` in Vercel and trigger a **Redeploy** (Vite bakes `VITE_*` at build time). |
| **404 on page refresh (`/incidents`, `/users`)** | Missing SPA rewrite rules on Vercel | Ensure [client/vercel.json](client/vercel.json) is committed and Vercel Root Directory is `client`. |
