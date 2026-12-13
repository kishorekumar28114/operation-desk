# Operation_Desk

Operation_Desk is an IT operations management platform for reporting, assigning, tracking and resolving incidents, and reviewing software change requests.

## Development stages

Development follows a staged workflow:

1. Project planning and environment setup
2. Complete backend implementation
3. Postman backend testing
4. Backend bug fixing and verification
5. Frontend implementation
6. Frontend-backend integration
7. End-to-end testing and deployment
8. Final documentation and submission

Frontend work is intentionally outside the current scope.

## Prerequisites

- Node.js 20.19 or later
- npm
- MongoDB Atlas account or another MongoDB deployment
- Git

## Stage 1 setup

Install dependencies:

```bash
npm install
```

Copy the environment template in PowerShell:

```bash
Copy-Item server/.env.example server/.env
```

Replace every placeholder in `server/.env`, especially `MONGODB_URI` and `JWT_ACCESS_SECRET`. The JWT secret must be a long random value of at least 32 characters. Never commit `.env`.

## MongoDB Atlas

1. Create a MongoDB Atlas cluster.
2. Create a database user with a strong generated password.
3. Add the development machine's network IP to Atlas network access.
4. Copy the standard Node.js connection string.
5. Replace `<username>`, `<password>`, `<cluster>`, and `<database>` in `MONGODB_URI`.

Keep cluster, database-user, and JWT credentials private.

## Starting the backend

The server validates its environment, connects to MongoDB, and only then
starts listening on the configured port. Missing or invalid configuration or
a failed database connection prevents startup. The initial health endpoint is
`GET http://localhost:5000/api/v1/health`.

Authentication routes are available at `/api/v1/auth/register`,
`/api/v1/auth/login`, and `/api/v1/auth/me`. Public registration always creates
a Developer account; privileged roles are provisioned through the documented
Admin workflow. To create the initial Admin, register a regular account and run
`node scripts/promoteAdmin.js admin@example.com` once using that account's
email; the command uses the configured MongoDB URI and refuses subsequent
initial promotions.

## Available scripts

- `npm start` - start the server
- `npm run dev` - start the server with nodemon
- `npm test` - run Jest tests once
- `npm run test:watch` - run Jest in watch mode

## Documentation

Detailed project documentation is maintained in `docs/`.

## Postman

Import `postman/Operation_Desk.postman_collection.json` and
`postman/Operation_Desk.postman_environment.json`. Register and log in to
populate the token, create the initial Admin through the CLI, then populate
role-specific tokens/IDs in the environment for the corresponding workflows.
The collection has been prepared but manual Postman execution is pending Stage 3.
