# Authorization Matrix

| Capability | Admin | Manager | Developer |
|---|---|---|---|
| Register/login/get profile | Yes | Yes | Yes |
| List/view user directory | Yes | Yes | No |
| View own user profile | Yes | Yes | Yes |
| Update own name/email | Yes | Yes | Yes |
| Change another user's role | Yes | No | No |
| Change own role | No | No | No |
| Report incident | Yes | Yes | Yes |
| Assign incident to Developer | Yes | Yes | No |
| View incident | All | All | Reported or assigned |
| Update incident fields | All | All | Assigned only |
| Change status/resolve/close | All | All | Assigned only |
| Comment on incident | All | All | Reported or assigned |
| Submit change | Yes | Yes | Yes |
| Review another user's change | Yes | Yes | No |
| Read audit logs | Admin only | No | No |

Incident access, field updates, status transitions, and comment permissions are
enforced server-side. Only `Resolved` incidents may transition to `Closed`;
developers must be assigned to change incident status.
Change requesters cannot review their own requests; only Managers/Admins can
review and terminal decisions cannot be changed through the review API.
Audit records are visible to Admins only and have no API mutation routes.
