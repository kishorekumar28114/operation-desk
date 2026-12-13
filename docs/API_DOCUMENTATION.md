# API Documentation

Implemented REST APIs are under `/api/v1`.

## Authentication

- `POST /api/v1/auth/register` — public; accepts `{ "name", "email", "password" }`; creates a Developer only; returns `201` with a safe user object. Duplicate email returns `409`; invalid input returns `400`.
- `POST /api/v1/auth/login` — public and rate-limited; accepts `{ "email", "password" }`; returns `200` with a JWT access token and safe user object. Invalid credentials return a generic `401`.
- `GET /api/v1/auth/me` — requires `Authorization: Bearer <token>`; returns `200` with the current user's safe profile. Missing/invalid token returns `401`.

Passwords are stored as bcrypt hashes and never included in the API user serialization. JWT claims contain the user ID (`sub`); each authenticated request reloads the user so deleted accounts and changed roles do not keep stale access.

## Users

- `GET /api/v1/users` — Manager/Admin; optional `page` and `limit` (maximum 100), returns safe paginated users.
- `GET /api/v1/users/:id` — authenticated; users may view themselves, Managers/Admins may view any user.
- `PATCH /api/v1/users/:id` — authenticated, self only; accepts `name` and/or `email`, never `role`.
- `PATCH /api/v1/users/:id/role` — Admin only; changes another user's role; self-role changes return `403`.

The initial Admin is provisioned after creating a normal account:

```powershell
node scripts/promoteAdmin.js admin@example.com
```

The CLI can only perform the initial promotion once and refuses if an Admin
already exists. Subsequent role changes use the Admin-only role endpoint.

## Core resources

- `/api/v1/users` — implemented user routes are listed above.
- `POST /api/v1/incidents` — authenticated; create an incident with title, description, severity, priority, and category.
- `GET /api/v1/incidents` — authenticated; supports `page`, `limit` (maximum 100), `search`, `status`, `severity`, `priority`, and `assignedTo` filters. Developers see only incidents they reported or are assigned; Managers/Admins see all.
- `GET /api/v1/incidents/:id` — authenticated; accepts MongoDB ID or incident reference and enforces the same visibility rule.
- `PATCH /api/v1/incidents/:id` — Managers/Admins may update permitted fields; Developers may update permitted fields only when assigned.
- `PATCH /api/v1/incidents/:id/assign` — Manager/Admin; assign an open/assigned incident to an existing Developer. Assignment sets status to `Assigned`.
- `PATCH /api/v1/incidents/:id/status` — assigned Developer or Manager/Admin; valid transitions are `Open -> Assigned -> In Progress -> Resolved -> Closed`. Resolving requires `resolutionDetails`; only `Resolved` incidents may be closed.
- `POST /api/v1/incidents/:id/comments` and `GET /api/v1/incidents/:id/comments` — authenticated users with access to the incident; comments include the safe author profile and creation time.
- `POST /api/v1/changes` — authenticated; submits a change including reason, risk assessment, implementation plan, rollback plan, and planned date.
- `GET /api/v1/changes` — authenticated; Developers see their own requests; Managers/Admins can list all. Supports status and bounded pagination filters.
- `GET /api/v1/changes/:id` and `GET /api/v1/changes/:id/history` — requester or Manager/Admin.
- `PATCH /api/v1/changes/:id/review` — Manager/Admin; requester self-review is forbidden. `Submitted -> Under Review -> Approved|Rejected`; rejection requires `rejectionReason`; terminal requests cannot be reviewed again.
- `/api/v1/dashboard`
- `GET /api/v1/audit-logs` — Admin only; supports `page`, `limit` (maximum 100), `action`, `entityType`, `actor`, `entityId`, `from`, and `to` filters. No write/delete endpoints exist.
- `GET /api/v1/dashboard/summary` — Manager/Admin; returns total/open/in-progress/resolved/critical incident counts, full severity and status distributions, and total/pending change-request counts by status. Counts use MongoDB aggregation.

All JSON endpoints use the centralized error response format. Invalid request
data returns `400`, missing or invalid authentication returns `401`, role or
resource access denial returns `403`, missing records return `404`, duplicate
registration returns `409`, and invalid workflow transitions return `409`.
Pagination defaults to page 1 with 20 records and is capped at 100.

Import `postman/Operation_Desk.postman_collection.json` and
`postman/Operation_Desk.postman_environment.json` for request examples covering
success, invalid input, unauthorized/forbidden access, missing records, and
incident/change workflows. The collection has not been manually executed; that
verification remains for Stage 3.
