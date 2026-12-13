const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const AppError = require("../utils/AppError");

async function listAuditLogs(query) {
  const page = query.page || 1;
  const limit = Math.min(query.limit || 20, 100);
  const filter = {};

  for (const field of ["action", "entityType"]) {
    if (query[field]) filter[field] = query[field];
  }
  for (const field of ["actor", "entityId"]) {
    if (query[field]) {
      if (!mongoose.isValidObjectId(query[field])) {
        throw new AppError(`Invalid ${field} filter`, 400, "VALIDATION_ERROR");
      }
      filter[field] = query[field];
    }
  }
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = query.from;
    if (query.to) filter.createdAt.$lte = query.to;
  }

  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actor", "name email role")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);
  return { logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

module.exports = { listAuditLogs };
