# Architecture

## Request flow

`Routes -> Middleware -> Controllers -> Services -> Models -> MongoDB`

- `server/src/server.js` validates startup configuration, establishes the MongoDB connection, and begins listening only after the connection succeeds.
- `server/src/app.js` configures the Express middleware and exposes a basic API health endpoint; importing the app does not open a port.
- `server/src/config/env.js` loads `server/.env` and validates the server's environment.
- `server/src/config/database.js` connects Mongoose and allows connection errors to propagate to startup.
- `server/src/middleware/validate.js` validates request sections with Zod and stores parsed data in `req.validated`.
- `server/src/middleware/errorHandler.js` formats not-found and request errors consistently, returning generic responses for unexpected failures.
- `server/src/middleware/authenticate.js` validates Bearer JWTs and reloads the current user from MongoDB; `authorizeRoles.js` enforces role permissions.
- `server/src/utils/AppError.js` represents expected operational HTTP errors.
- Routes define endpoints and attach middleware.
- Middleware handles authentication, authorization, validation, and errors.
- Controllers parse requests and return responses.
- Services implement business and workflow rules.
- Models define Mongoose schemas and indexes.
- Utilities provide shared responses and error types.

## Backend layout

- `server/src/config/` - environment and infrastructure configuration.
- `server/src/controllers/` - HTTP request handlers.
- `server/src/middleware/` - authentication and cross-cutting middleware.
- `server/src/models/` - Mongoose models.
- `server/src/routes/` - REST route definitions.
- `server/src/services/` - domain and workflow logic.
- `server/src/utils/` - shared helpers and errors.
- `server/tests/` - Jest and Supertest coverage.
- `postman/` - importable API collection and local environment template.

## Initial middleware

The Express application uses Helmet, a CORS allowlist sourced from `CLIENT_URL`,
JSON parsing limited to 1 MB, and a rate limit of 100 API requests per IP per
15-minute window.

Request validation and error handlers are mounted after route definitions.
Validation errors return safe field paths without submitted values; unexpected
errors return a generic internal-server response without stack traces.

Authentication/user routes delegate HTTP handling to controllers and business
operations to services. Registration and role/initial-admin changes write their
audit events in MongoDB transactions.

Incident and change lifecycle writes are also paired transactionally with
audit records. Dashboard statistics use MongoDB aggregation pipelines.
