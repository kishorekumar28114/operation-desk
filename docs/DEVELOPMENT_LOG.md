# Development Log

## Stage 1 - Project planning and environment setup

- Status: Complete.
- Repository baseline inspected on branch `code0/c-users-kisho-code0-plans-opsdesk-stage-1`.
- Node.js `v25.2.1` and npm `11.6.2` confirmed.
- Root package manifest and package lock created for the backend and testing dependencies.
- Initial `server/src` and `server/tests` structure created.
- `.gitignore` and `server/.env.example` added.
- Initial project documentation added.
- `npm install` completed successfully and installed 421 packages.
- npm reported 21 dependency audit findings: 19 moderate and 2 critical. They remain unresolved pending dependency review.
- No frontend implementation has started.

## Stage 2 - Milestone 1: Express application and MongoDB connection

- Status: Complete.
- Added validated environment loading and MongoDB connection startup.
- Added an import-safe Express app with Helmet, configured CORS, JSON parsing, API rate limiting, and a health endpoint.
- `npm install` added `dotenv`; npm reported 19 moderate findings in its install summary. A full audit has not been successfully run in the current checkout.
- `npm test` passed: 3 suites and 7 tests.
- `node --check` passed for `server/src/config/env.js`, `server/src/config/database.js`, `server/src/app.js`, and `server/src/server.js`.
- Live MongoDB Atlas connectivity has not been verified because no project credentials are configured.

## Stage 2 - Milestone 2.1: Database health and configuration safeguards

- Added `GET /api/v1/health/db`, which reads Mongoose connection `readyState` and reports `connected` (HTTP 200) or `disconnected` (HTTP 503) without returning URI or credentials.
- Configured Mongoose server selection timeout to 5 seconds; rejected connections continue to propagate unchanged.
- Environment configuration continues to validate required MongoDB URI and supported URI scheme while reporting only field names and validation messages, never secret values.
- Added tests for connected and disconnected health states and for omission of database connection details.
- `npm test` passed: 3 suites and 9 tests.
- `node --check` passed for `server/src/config/env.js`, `server/src/config/database.js`, and `server/src/app.js`.
- The tests mock Mongoose state; live MongoDB Atlas connectivity has not been tested.

## Stage 2 - Milestone 2.2: Error handling and request validation

- Added Zod request validation middleware that stores parsed request sections in `req.validated` and excludes submitted values from validation details.
- Added `AppError`, not-found handling, malformed JSON handling, and centralized sanitized error responses.
- Mounted the not-found and error handlers after the current API routes.
- Added tests for valid/invalid input, unknown routes, malformed JSON, known errors, and sanitized unexpected errors.
- `npm test` passed: 4 suites and 16 tests.
- `node --check` passed for `server/src/middleware/validate.js`, `server/src/middleware/errorHandler.js`, `server/src/utils/AppError.js`, and `server/src/app.js`.

## Middleware follow-up: Validation sources and production logging

- Restricted validation middleware sources to `body`, `params`, and `query`; unsupported sources throw immediately.
- Unexpected error objects are not logged when `NODE_ENV` is `production`; generic client error responses are unchanged.
- Added tests for invalid query and route parameters, Zod coercion/default values reaching handlers, unsupported sources, and the production logging safeguard.
- `npm test` passed: 4 suites and 21 tests.
- `node --check` passed for `server/src/middleware/validate.js` and `server/src/middleware/errorHandler.js`.

## Stage 2 backend completion: persistence gate

- Installed `mongodb-memory-server` and added User/AuditLog models, an audit writer, and replica-set persistence tests.
- Initial fixture runs failed with `Missing required sub-document 'driver' in the client metadata document` under Jest. Adding `runtimeAdapters: { os: require("node:os") }` to the test-only Mongoose connection resolved the handshake; Mongoose passes these connection options to the MongoDB driver's `MongoClient`.
- Adjusted the password-hash assertion to reflect Mongoose's `select: false` behavior: an unselected property is present as `undefined`; explicitly selected hashes remain excluded by JSON serialization.
- `node --version`: `v25.2.1`.
- `npm ls mongoose mongodb mongodb-memory-server jest`: Jest `30.5.2`; Mongoose `9.13.4` with MongoDB driver `7.9.1`; mongodb-memory-server `10.4.3` with its nested MongoDB driver `6.22.0`.
- `npm test -- --runTestsByPath server/tests/models.test.js`: passed, 1 suite and 3 tests, covering persisted user retrieval/default role/hash privacy/unique email and append-only audit creation/update/delete prevention.
- `npm test`: passed, 5 suites and 24 tests.
- `node --check server/tests/helpers/mongo.js` and `node --check server/tests/models.test.js`: passed.
- `npm audit`: reports 22 findings (19 moderate, 3 critical) in development/test dependencies; `npm audit --omit=dev`: 0 vulnerabilities. No audit fix was run.
- Tests use a local MongoDB replica set; live Atlas connectivity has not been tested.

### Authentication endpoints and middleware

- Added public `POST /api/v1/auth/register` and `POST /api/v1/auth/login`, plus JWT-protected `GET /api/v1/auth/me`.
- Registration always sets `Developer`, hashes passwords with bcrypt, creates the user and registration audit event transactionally, and maps duplicate email to `409`.
- JWT access tokens use a required 32-character-minimum environment secret; authentication middleware verifies Bearer tokens and reloads the user from MongoDB. Login errors are intentionally generic and rate-limited.
- Added replica-set-backed tests for registration, forced role, hash storage/redaction, audit creation, duplicate email, login success/failure, and missing/invalid/valid `/me` access.
- `npm test` passed: 6 suites and 28 tests.
- Live Atlas connectivity has not been tested.

### User management, RBAC, and initial Admin promotion

- Added Manager/Admin directory listing, self-or-privileged user details, self-only name/email updates, and Admin-only role changes that prohibit self-role changes.
- Added role authorization middleware, paginated user directory results (maximum 100), and audit events for role changes.
- Added one-time `node scripts/promoteAdmin.js <email>` bootstrap flow. A transaction writes a unique bootstrap marker, promotes an existing user, and records the promotion; it refuses repeat use or if an Admin already exists.
- Added replica-set-backed role, profile privacy, role-escalation, audit, and one-time promotion tests.
- `npm test` passed: 7 suites and 34 tests. An initial run exposed Mongoose `new` option deprecation warnings; replaced these with `returnDocument: "after"` before finalizing.
- Live Atlas connectivity has not been tested.

### Incident creation, querying, updates, and assignment

- Added the Incident model with unique immutable generated references, status/severity/priority validation, reporter/assignee references, and query indexes.
- Added authenticated create/list/detail/update/assign APIs. List supports safe escaped search, status/severity/priority/assignee filters, and pagination capped at 100.
- Developers can view incidents they reported or are assigned and can update only assigned incidents; Managers/Admins can oversee/update all. Only Managers/Admins assign incidents, and assignees must be Developers.
- Incident creation, field updates, and assignment are each recorded transactionally in AuditLog. Assignment sets status to `Assigned`.
- Added real MongoDB integration tests covering creation, invalid/unauthenticated requests, query filters/search/pagination, visibility, role restrictions, assignment validation, updates, and audit events.
- `npm test` passed: 8 suites and 41 tests.

### Incident lifecycle and comments

- Added `PATCH /api/v1/incidents/:id/status` with only `Open -> Assigned -> In Progress -> Resolved -> Closed` transitions.
- Resolution requires non-empty resolution details; closing is allowed only from Resolved. Assigned Developers and Managers/Admins may progress statuses.
- Assignment now records the implicit Open-to-Assigned status audit event as well as the assignment event.
- Added `IncidentComment` persistence and authenticated comment create/list endpoints restricted to users with incident visibility. Comments are ordered oldest-first and include safe author profiles.
- Added replica-set tests for invalid/direct transitions, required resolution details, valid resolution/closure and audit records, plus authorized/unauthorized comment access and author association.
- `npm test` passed: 8 suites and 43 tests.
- Updated API, database, authorization, and development-log docs.

### Change request approval workflow

- Added ChangeRequest model with unique immutable reference, required reason/risk/implementation/rollback/date fields, requester/reviewer references, status, latest review note, and embedded review history.
- Added authenticated submit/list/detail/history routes and Manager/Admin review route.
- Developers see only their own requests; Managers/Admins can list/review all. Requesters cannot self-review.
- Enforced `Submitted -> Under Review -> Approved|Rejected`; terminal decisions cannot be reviewed again. Rejections require a reason.
- Submission and every review event are transactionally audited. Review history records reviewer, status, comments/reason, and timestamp.
- Added replica-set integration tests for valid/invalid submissions, requester visibility, role restrictions, self-approval prevention, missing rejection reason, approval/rejection history, audit events, and terminal transition prevention.
- `npm test` passed: 9 suites and 49 tests.
- Updated API, database, authorization, and development-log docs.

### Audit log query API

- Added Admin-only `GET /api/v1/audit-logs` with action/entity/actor/date filters and bounded pagination.
- Added actor-safe population and compound query indexes. No API update or delete routes exist; the AuditLog model also rejects query mutations/deletes.
- Added replica-set integration tests for unauthenticated/forbidden access, filtered/paginated Admin reads, invalid filters, safe actor serialization, absent mutation routes, and existing model immutability tests.
- `npm test` passed: 10 suites and 52 tests.
- Updated API, database, authorization, and development-log docs.

### Dashboard summary API

- Added Manager/Admin-only `GET /api/v1/dashboard/summary`.
- MongoDB `$facet` aggregation returns incident totals, Open/In Progress/Resolved/Critical counts, full status/severity distributions with zero-filled categories, and change-request total/pending/status counts.
- Added replica-set integration tests for unauthorized access, exact aggregation results across all categories, and empty database counts.
- `npm test` passed: 11 suites and 55 tests.
- Updated API documentation; dashboard data is calculated in MongoDB rather than by loading all records into the application.

### Backend documentation and API test artifacts

- Reconciled API, architecture, authorization, database design, known-limitations, and testing documentation against the implemented routes and schemas.
- Added an importable Postman v2.1 collection and local environment for health, authentication, user management, incidents, changes, audit logs, and dashboard workflows. The collection includes invalid, unauthorized, forbidden, and missing-resource examples.
- Added an automated Jest check that parses the Postman artifacts and verifies required workflows and environment variables; this does not execute API requests through Postman.
- Manual Postman execution and live Atlas connectivity remain unverified.
- Final `npm test` after adding the Postman artifact check: passed, 12 suites and 56 tests (0 failures).
