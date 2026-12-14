# AI-Assisted Development Log (Code0 & Antigravity)

This document records genuine AI-assisted development activities across the OpsDesk project, distinguishing between **Code0** (used for Stage 1, Stage 2 backend, and Stage 3 frontend milestones 1–4), **Antigravity** (used for Stage 3 User Management & Audit Logs, Postman guidance, final documentation, security review, and verification), and **manual developer verification**.

> **Transparency Note:** Detailed Code0 plan transcripts live outside this repository (`~/.code0/plans/`). For the Code0 activities below, technical facts are drawn directly from the repository's `.code0/tasks/` records, `docs/DEVELOPMENT_LOG.md`, and Git commit history; fields marked `[Developer to confirm/expand]` indicate personal review notes or prompts not stored in the repository.

---

## Activity 1: Backend Architecture, Security Middleware & MongoDB Persistence

- **Development Task:** Stage 1 project setup and Stage 2 Express foundation (`server/src/config/env.js`, `database.js`, `app.js`, `validate.js`, `errorHandler.js`, `User` and `AuditLog` models, and `mongodb-memory-server` replica-set test helper).
- **AI Tool Used:** **Code0** (tracked in `.code0/tasks/6b1ed20f64032c355053940b.md` through `.code0/tasks/6b1ee701a25f3964b64a84b5.md` and commits `fc61e36`, `13452d6`).
- **Assistance Provided:**
  - Scaffolded the layered Express architecture (`Routes → Middleware → Controllers → Services → Models`), Zod environment/request validation, Helmet/CORS/rate-limiting configuration, and sanitized error handling.
  - Diagnosed the `mongodb-memory-server` Jest handshake failure (`Missing required sub-document 'driver' in the client metadata document`) and applied the test-only `runtimeAdapters: { os: require("node:os") }` option in `server/tests/helpers/mongo.js`.
- **Independent Verification & Developer Review:**
  - Reviewed `env.js`, `validate.js`, and `errorHandler.js` to confirm no submitted values or stack traces leak in responses.
  - Executed `npm test` against `mongodb-memory-server` (reaching 5 suites / 24 tests at persistence completion) and `node --check` syntax checks (`docs/DEVELOPMENT_LOG.md`).
  - `[Developer to confirm/expand: any manual code adjustments or prompt iterations performed during Stage 1/2 Code0 sessions.]`
- **Actual Outcome:** Established a clean, tested backend foundation with append-only `AuditLog` query hooks and hidden `passwordHash` serialization on `User`.

---

## Activity 2: Backend Auth, RBAC, Incident/Change Workflows & Postman Artifacts

- **Development Task:** Complete backend domain implementation (`auth`, `users`, `incidents`, `changes`, `audit-logs`, `dashboard/summary`, `scripts/promoteAdmin.js`), backend Jest test suites, and Postman collection/environment (`postman/`).
- **AI Tool Used:** **Code0** (tracked in `.code0/tasks/6b1ee701a25f3964b64a84b5.md` and commit `13452d6`).
- **Assistance Provided:**
  - Implemented transactional service workflows pairing mutations with `AuditLog` entries, strict incident (`Open → Assigned → In Progress → Resolved → Closed`) and change (`Submitted → Under Review → Approved | Rejected`) state machines, self-review prevention, `$facet` dashboard aggregations, and the one-time `promoteAdmin.js` script.
  - Replaced deprecated Mongoose `new: true` usage with `returnDocument: "after"` after test warnings appeared.
  - Generated `postman/Operation_Desk.postman_collection.json`, `postman/Operation_Desk.postman_environment.json`, and `server/tests/postman.test.js`.
- **Independent Verification & Developer Review:**
  - Verified automated backend suite via `npm test` (12 test suites, 56 tests passed, 0 failures).
  - **Manual Developer Verification:** Configured live MongoDB Atlas credentials locally in `server/.env` (excluded from Git), promoted an Admin via CLI, and manually executed the Postman collection endpoints against the live server and Atlas cluster.
- **Actual Outcome:** Complete, RBAC-enforced REST API verified by both automated Jest/Supertest suites and manual Postman execution.

---

## Activity 3: Frontend Foundation, Dashboard, Incident & Change Management Modules

- **Development Task:** Stage 3 frontend setup (`client/`) and implementation of Authentication/Session Restoration, Dashboard charts, Incident Management, and Change Management (commits `d56ceee`, `84f48d7`, `d770185`, tracked in `.code0/tasks/6b1ef3e4...` through `.code0/tasks/6b1fabef...`).
- **AI Tool Used:** **Code0**.
- **Assistance Provided:**
  - Built the React 19 + Vite 6 + Tailwind CSS workspace, Axios interceptor (`sessionStorage` token injection and `401` invalid-session handling), `AuthContext`, `ProtectedRoute`/`PublicOnlyRoute`, `AppLayout`, Recharts dashboard, and Incident/Change list and detail workflows.
  - Applied the Windows `@rollup/wasm-node@4.34.9` npm override in `client/package.json` to resolve native Rollup binary blocks (`ERR_DLOPEN_FAILED`).
  - Built the Vitest + React Testing Library integration test harness (`client/src/test/auth.integration.jsx`) against the real Express app and `mongodb-memory-server`.
- **Independent Verification & Developer Review:**
  - Verified 26/26 frontend integration tests, `vite build`, and 12/12 backend regression suites at Milestone 4 completion.
  - `[Developer to confirm/expand: any specific UI/UX or code review feedback given between Code0 Milestones 1–4.]`
- **Actual Outcome:** Four core frontend modules integrated with the live Express API and covered by real-backend integration tests.

---

## Activity 4: User Management & Audit Logs Frontend Modules

- **Development Task:** Implement the remaining two Stage 3 frontend modules — User Management (`/users`, `/users/:userId`) and Audit Logs (`/audit-logs`) — plus integration tests (commit `8df394d`).
- **AI Tool Used:** **Antigravity**.
- **Assistance Provided:**
  - Inspected backend user and audit routes/services first; identified that `GET /api/v1/users` supports pagination (`page`, `limit`) without server-side `search` or `role` query params, and designed client-side current-page filtering with explicit scope labeling.
  - Created `client/src/api/users.js` (re-exporting `fetchUsers` in `incidents.js` to prevent duplication), `client/src/api/auditLogs.js`, `UsersPage.jsx`, `UserDetailPage.jsx`, and `AuditLogsPage.jsx`; wired navigation links in `AppLayout.jsx` and routes in `App.jsx`; added `updateSessionUser` to `AuthContext.jsx`.
  - Added 6 Vitest integration tests covering user directory loading/pagination/filtering, Admin role assignment, self-role prevention, own-profile update, Developer `403` restriction, audit log loading/pagination/read-only metadata inspection, action/entity filters, empty state, Admin-only restriction, and API error/retry recovery.
- **Independent Verification & Developer Review:**
  - Ran `npm run test:integration --prefix client` (32 passed), `npm run build --prefix client` (passed), and `npm test` (12 suites, 56 tests passed).
  - **Manual Developer Verification:** Created `client/.env` from `client/.env.example`, started both servers against MongoDB Atlas, and manually verified all 6 frontend modules in the browser (plus captured screenshots in `screenshots/`).
- **Actual Outcome:** All 6 required OpsDesk frontend modules are implemented, wired, and verified.

---

## Activity 5: Final Documentation, Security Hygiene & Regression Verification

- **Development Task:** Complete final submission readiness — rewrite root `README.md`, audit `.gitignore` and Git history for secrets, run non-destructive dependency audits, document AI usage (`docs/AI_USAGE.md`), and execute final regression verification.
- **AI Tool Used:** **Antigravity**.
- **Assistance Provided:**
  - Scanned tracked files (`git ls-files`) and Git history for accidental secrets or `.env` commits; verified `.gitignore` excludes `server/.env` and `client/.env` while preserving `.env.example` templates.
  - Ran `npm audit` and `npm audit --omit=dev` on both root and `client/` without `--force`.
  - Rewrote `README.md` with verified project structure, architecture diagram, setup steps, API overview, role permissions, testing commands, screenshot placeholders, and genuine known limitations.
- **Independent Verification & Developer Review:**
  - Re-executed `npm run test:integration --prefix client`, `npm run build --prefix client`, and `npm test` after documentation and `.gitignore` updates, and verified exact outputs.
  - **Manual Developer Verification Required:** Review `README.md` and `docs/AI_USAGE.md`, align screenshot filenames in `screenshots/` if needed, and approve the final commit/push to GitHub.
- **Actual Outcome:** Documentation, security checks, and regression verification are complete and ready for final submission review.
