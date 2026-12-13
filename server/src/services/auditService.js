const AuditLog = require("../models/AuditLog");

async function recordAudit({
  actor = null,
  action,
  entityType,
  entityId = null,
  details = {},
  session,
  sessionOptions = {},
}) {
  const [record] = await AuditLog.create(
    [{ actor, action, entityType, entityId, details }],
    session ? { ...sessionOptions, session } : undefined,
  );
  return record;
}

module.exports = { recordAudit };
