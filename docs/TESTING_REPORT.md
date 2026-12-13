# Testing Report

# Testing Report

## Automated suite

Command run from the repository root:

```text
npm test
```

Actual result after the Stage 2 implementation and documentation/Postman updates:

```text
Test Suites: 12 passed, 12 total
Tests:       56 passed, 56 total
Snapshots:   0 total
```

Jest reported all of these suites as passing:

- `server/tests/app.test.js`
- `server/tests/audit.test.js`
- `server/tests/auth.test.js`
- `server/tests/changes.test.js`
- `server/tests/dashboard.test.js`
- `server/tests/database.test.js`
- `server/tests/incidents.test.js`
- `server/tests/middleware.test.js`
- `server/tests/models.test.js`
- `server/tests/postman.test.js`
- `server/tests/server.test.js`
- `server/tests/users.test.js`

The API and persistence suites use Jest/Supertest with a local MongoDB
single-member replica set; they exercise successful and failed registration and
authentication, role restrictions, incident visibility/assignment/status
transitions/comments, change submission/review/self-approval and rejection
reasons, audit access/immutability, and dashboard aggregation. The model tests
also verify persisted document retrieval, password-hash selection/serialization,
unique email enforcement, and audit-log update/delete prevention.

The Postman Jest suite validates the collection and environment JSON and checks
that representative API workflows and variables are present. It does not send
requests using Postman.

## Not run

- The Postman collection has not been manually executed.
- The backend has not been tested against a live MongoDB Atlas deployment.
- Frontend or end-to-end testing is outside this backend stage.
