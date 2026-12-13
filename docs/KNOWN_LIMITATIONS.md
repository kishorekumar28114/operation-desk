# Known Limitations

- The Stage 2 backend implementation and automated API workflows are complete.
- Frontend implementation is not started.
- MongoDB Atlas credentials have not been supplied.
- Integration tests use a local MongoDB replica set; live Atlas connectivity remains unverified.
- The Postman collection/environment are prepared, but manual Postman testing remains for Stage 3.
- Production deployment and end-to-end frontend integration are outside this backend stage.
- Rate limiting uses process-local memory and is not shared across multiple server instances.
- Password recovery, email verification, refresh-token rotation, and account deactivation are not implemented.
- `npm audit` reports 22 development/test dependency findings (19 moderate, 3 critical); `npm audit --omit=dev` reports 0 vulnerabilities. No dependency remediation has been applied.
