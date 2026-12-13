const crypto = require("node:crypto");
const mongoose = require("mongoose");
const ChangeRequest = require("../models/ChangeRequest");
const AppError = require("../utils/AppError");
const { recordAudit } = require("./auditService");

const MAX_LIMIT = 100;

function isReviewer(user) {
  return user.role === "Admin" || user.role === "Manager";
}

function pagination(query) {
  const page = query.page || 1;
  const limit = Math.min(query.limit || 20, MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

function identityFilter(id) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { reference: id };
}

async function findVisibleChange(id, user, session) {
  const filter = isReviewer(user)
    ? identityFilter(id)
    : { $and: [identityFilter(id), { requestedBy: user._id }] };
  let query = ChangeRequest.findOne(filter);
  if (session) query = query.session(session);
  const change = await query;
  if (!change) throw new AppError("Change request not found", 404, "CHANGE_NOT_FOUND");
  return change;
}

async function submitChange(input, actor) {
  const session = await mongoose.startSession();
  let change;
  try {
    await session.withTransaction(async () => {
      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const reference = `CHG-${datePart}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      [change] = await ChangeRequest.create(
        [{ ...input, reference, requestedBy: actor._id, status: "Submitted" }],
        { session },
      );
      await recordAudit({
        actor: actor._id,
        action: "CHANGE_REQUEST_SUBMITTED",
        entityType: "ChangeRequest",
        entityId: change._id,
        details: { reference },
        session,
      });
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Change reference conflict; please retry", 409, "REFERENCE_CONFLICT");
    }
    throw error;
  } finally {
    await session.endSession();
  }
  return change;
}

async function listChanges(query, user) {
  const { page, limit, skip } = pagination(query);
  const filter = isReviewer(user)
    ? (query.status ? { status: query.status } : {})
    : { requestedBy: user._id, ...(query.status ? { status: query.status } : {}) };
  const [changes, total] = await Promise.all([
    ChangeRequest.find(filter)
      .populate("requestedBy reviewer", "name email role")
      .sort({ createdAt: -1, _id: 1 })
      .skip(skip)
      .limit(limit),
    ChangeRequest.countDocuments(filter),
  ]);
  return { changes, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getChange(id, user) {
  const change = await findVisibleChange(id, user);
  return change.populate("requestedBy reviewer", "name email role");
}

async function getChangeHistory(id, user) {
  const change = await findVisibleChange(id, user);
  return change.reviewHistory.map((entry) => ({
    reviewer: entry.reviewer,
    status: entry.status,
    comments: entry.comments,
    createdAt: entry.createdAt,
  }));
}

async function reviewChange(id, { status, comments = "", rejectionReason }, actor) {
  if (!isReviewer(actor)) {
    throw new AppError("Only Managers and Admins may review changes", 403, "FORBIDDEN");
  }
  const reviewNote = status === "Rejected" ? rejectionReason : comments;

  const session = await mongoose.startSession();
  let change;
  try {
    await session.withTransaction(async () => {
      change = await findVisibleChange(id, actor, session);
      if (change.requestedBy.toString() === actor._id.toString()) {
        throw new AppError("Requesters cannot review their own changes", 403, "SELF_APPROVAL");
      }

      const allowed = change.status === "Submitted"
        ? status === "Under Review"
        : change.status === "Under Review" && ["Approved", "Rejected"].includes(status);
      if (!allowed) {
        throw new AppError("Change request cannot transition to this status", 409, "INVALID_TRANSITION");
      }

      change.status = status;
      change.reviewer = actor._id;
      change.reviewComments = reviewNote || "";
      change.reviewHistory.push({ reviewer: actor._id, status, comments: reviewNote || "" });
      await change.save({ session });

      let action = "CHANGE_REVIEW_STARTED";
      if (status === "Approved") action = "CHANGE_APPROVED";
      if (status === "Rejected") action = "CHANGE_REJECTED";
      await recordAudit({
        actor: actor._id,
        action,
        entityType: "ChangeRequest",
        entityId: change._id,
        details: { status, comments: reviewNote || "" },
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  return change.populate("requestedBy reviewer", "name email role");
}

module.exports = { getChange, getChangeHistory, listChanges, reviewChange, submitChange };
