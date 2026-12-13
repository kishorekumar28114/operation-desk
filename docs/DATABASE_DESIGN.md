# Database Design

## Planned collections

- `users`
- `incidents`
- `incidentcomments`
- `changerequests`
- `auditlogs`

## Design notes

Reference fields should use Mongoose `ObjectId` values. Unique incident and change references should be generated server-side and indexed. Audit records should be append-oriented and should not be user-editable.

## Planned indexes

User email uniqueness, incident status/severity/priority/assignee filtering, incident reference uniqueness, change-reference uniqueness, change approval status, and audit entity/timestamp indexes.

Implementation details are pending backend stages.
