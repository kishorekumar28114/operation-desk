const auditQueryService = require("../services/auditQueryService");

async function list(req, res) {
  const result = await auditQueryService.listAuditLogs(req.validated.query);
  return res.status(200).json({ success: true, data: result });
}

module.exports = { list };
