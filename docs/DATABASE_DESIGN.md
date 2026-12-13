# Database Design

The backend uses Mongoose models with MongoDB collections. Object references use
Mongoose `ObjectId` values.

## Implemented collections

### `users`

| Field | Type | Rules |
|---|---|---|
| `name` | String | Required, trimmed, 2-100 characters |
| `email` | String | Required, normalized lowercase/trimmed, unique index, max 254 characters |
| `passwordHash` | String | Required, excluded from default queries and JSON/object serialization |
| `role` | String | Required; `Admin`, `Manager`, or `Developer`; defaults to `Developer` |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

The unique email index is enforced by MongoDB. Auth services must explicitly
select `passwordHash` only when checking credentials.

### `auditlogs`

| Field | Type | Rules |
|---|---|---|
| `actor` | ObjectId -> User | Optional, supports system-attributed events |
| `action` | String | Required, trimmed, max 100 characters |
| `entityType` | String | Required, trimmed, max 100 characters |
| `entityId` | ObjectId | Optional |
| `details` | Mixed | Defaults to an empty object; callers must not store secrets |
| `createdAt` | Date | Creation timestamp only |

Audit records are append-only through the Mongoose model API: model query
update/delete operations and document deletion throw. No audit mutation API is
provided. Access to the underlying database remains an administrative trust
boundary. Indexes support `{ entityType, entityId, createdAt }`, `{ actor,
createdAt }`, and `{ action, createdAt }` lookups.

### `adminbootstraps`

Stores the single `_id: "initial-admin-promotion"` marker and promoted user
reference. A transaction writes the marker, promoted role, and system-attributed
audit record together. Its unique `_id` prevents concurrent or repeated initial
promotions.

### `incidents`

| Field | Type | Rules |
|---|---|---|
| `reference` | String | Required, unique, immutable server-generated `INC-YYYYMMDD-XXXXXX` |
| `title` | String | Required, trimmed, 3-200 characters |
| `description` | String | Required, trimmed, 3-10,000 characters |
| `severity`, `priority` | String | `Critical`, `High`, `Medium`, or `Low` |
| `status` | String | `Open`, `Assigned`, `In Progress`, `Resolved`, or `Closed`; defaults to `Open` |
| `category` | String | Required, trimmed, 2-100 characters |
| `reportedBy`, `assignedTo` | ObjectId -> User | Reporter required; assignee nullable |
| `resolutionDetails` | String | Required when status becomes `Resolved` |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

Indexes include unique reference, reporter, assignee, status/severity/priority/
assignee compound filters, and descending creation time.

### `incidentcomments`

| Field | Type | Rules |
|---|---|---|
| `incident` | ObjectId -> Incident | Required, indexed |
| `author` | ObjectId -> User | Required |
| `body` | String | Required, trimmed, 1-5,000 characters |
| `createdAt` | Date | Creation timestamp only |

Comments are returned in creation order; reads and writes require incident
visibility. The compound `{ incident, createdAt }` index supports comment
history retrieval.

### `changerequests`

| Field | Type | Rules |
|---|---|---|
| `reference` | String | Required, unique, immutable server-generated `CHG-YYYYMMDD-XXXXXX` |
| `title`, `description`, `reason` | String | Required and bounded; explain the change and business reason |
| `riskAssessment` | String | Required, trimmed, 3-10,000 characters |
| `implementationPlan`, `rollbackPlan` | String | Required, trimmed, 3-10,000 characters |
| `requestedBy` | ObjectId -> User | Required |
| `status` | String | `Submitted`, `Under Review`, `Approved`, or `Rejected`; defaults to `Submitted` |
| `reviewer` | ObjectId -> User | Nullable until reviewed |
| `reviewComments` | String | Latest review note or rejection reason |
| `plannedImplementationDate` | Date | Required |
| `reviewHistory` | Embedded array | Reviewer, status, comments/reason, timestamp |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

Indexes support status and requester listings sorted by creation time.

## Test persistence

Automated persistence tests use `mongodb-memory-server` as a local one-member
replica set. The replica set supports transaction-capable MongoDB semantics for
later integration tests. Its binary cache is stored under ignored
`server/.cache/mongodb-binaries`; tests do not require Atlas credentials.

The change-request, incident-comment, user, and audit collections above are all
implemented. Database access is not intended to bypass authorization or the
append-only audit model safeguards.
