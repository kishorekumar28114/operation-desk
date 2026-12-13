# Requirements

## Functional requirements

Authentication, role-based user management, incident management, incident comments, change requests, approval workflows, audit logs, and dashboard summaries.

## Non-functional requirements

- Passwords must use bcrypt hashing.
- Protected APIs must require valid JWT authentication.
- Incoming data must be validated with Zod.
- Errors must use centralized handling and consistent responses.
- Sensitive values must remain in environment variables.
- Database queries and indexes must support operational filtering.
- Automated backend tests must use Jest and Supertest.

## Stage status

Stage 1 is the setup stage. Backend functionality and tests are pending.
