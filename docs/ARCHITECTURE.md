# Architecture

## Request flow

`Routes -> Middleware -> Controllers -> Services -> Models -> MongoDB`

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
