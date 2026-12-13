const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Incident = require("../models/Incident");
const IncidentComment = require("../models/IncidentComment");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { recordAudit } = require("./auditService");

const PAGE_SIZE_MAX = 100;
const OVERSEER_ROLES = ["Admin", "Manager"];

function isOverseer(user) {
  return OVERSEER_ROLES.includes(user.role);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function visibilityFilter(user) {
  return isOverseer(user)
    ? {}
    : { $or: [{ reportedBy: user._id }, { assignedTo: user._id }] };
}

function queryFilter(query, user) {
  const filter = { ...visibilityFilter(user) };
  for (const field of ["status", "severity", "priority", "assignedTo"]) {
    if (query[field]) filter[field] = query[field];
  }
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search), "i");
    const searchFilter = { $or: [{ title: expression }, { description: expression }] };
    if (filter.$or) {
      return { $and: [filter, searchFilter] };
    }
    return { ...filter, ...searchFilter };
  }
  return filter;
}

function paginate(query) {
  const page = query.page || 1;
  const limit = Math.min(query.limit || 20, PAGE_SIZE_MAX);
  return { page, limit, skip: (page - 1) * limit };
}

async function findAccessibleIncident(id, user, session) {
  const identity = mongoose.isValidObjectId(id) ? { _id: id } : { reference: id };
  const filter = isOverseer(user)
    ? identity
    : { $and: [identity, { $or: [{ reportedBy: user._id }, { assignedTo: user._id }] }] };
  let query = Incident.findOne(filter);
  if (session) query = query.session(session);
  const incident = await query;
  if (!incident) throw new AppError("Incident not found", 404, "INCIDENT_NOT_FOUND");
  return incident;
}

async function createIncident(input, actor) {
  const session = await mongoose.startSession();
  let incident;
  try {
    await session.withTransaction(async () => {
      const date = new Date();
      const datePart = date.toISOString().slice(0, 10).replace(/-/g, "");
      const reference = `INC-${datePart}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      [incident] = await Incident.create(
        [{ ...input, reference, reportedBy: actor._id, status: "Open", assignedTo: null }],
        { session },
      );
      await recordAudit({
        actor: actor._id,
        action: "INCIDENT_CREATED",
        entityType: "Incident",
        entityId: incident._id,
        details: { reference },
        session,
      });
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Incident reference conflict; please retry", 409, "REFERENCE_CONFLICT");
    }
    throw error;
  } finally {
    await session.endSession();
  }
  return incident;
}

async function listIncidents(query, user) {
  const { page, limit, skip } = paginate(query);
  const filter = queryFilter(query, user);
  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .populate("reportedBy", "name email role")
      .populate("assignedTo", "name email role")
      .sort({ createdAt: -1, _id: 1 })
      .skip(skip)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);
  return { incidents, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getIncident(id, user) {
  return findAccessibleIncident(id, user)
    .then((incident) => incident.populate("reportedBy assignedTo", "name email role"));
}

async function updateIncident(id, updates, actor) {
  const session = await mongoose.startSession();
  let incident;
  try {
    await session.withTransaction(async () => {
      incident = await findAccessibleIncident(id, actor, session);
      if (!isOverseer(actor) && incident.assignedTo?.toString() !== actor._id.toString()) {
        throw new AppError("Only assigned Developers may update this incident", 403, "FORBIDDEN");
      }
      Object.assign(incident, updates);
      await incident.save({ session });
      await recordAudit({
        actor: actor._id,
        action: "INCIDENT_UPDATED",
        entityType: "Incident",
        entityId: incident._id,
        details: { fields: Object.keys(updates) },
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  return incident;
}

async function assignIncident(id, assigneeId, actor) {
  const assignee = await User.findById(assigneeId);
  if (!assignee || assignee.role !== "Developer") {
    throw new AppError("Assignee must be an existing Developer", 400, "INVALID_ASSIGNEE");
  }

  const session = await mongoose.startSession();
  let incident;
  try {
    await session.withTransaction(async () => {
      incident = await findAccessibleIncident(id, actor, session);
      if (incident.status !== "Open" && incident.status !== "Assigned") {
        throw new AppError("Only open or assigned incidents can be assigned", 409, "INVALID_TRANSITION");
      }
      const previousStatus = incident.status;
      incident.assignedTo = assignee._id;
      incident.status = "Assigned";
      await incident.save({ session });
      await recordAudit({
        actor: actor._id,
        action: "INCIDENT_ASSIGNED",
        entityType: "Incident",
        entityId: incident._id,
        details: { assigneeId: assignee._id },
        session,
      });
      if (previousStatus !== incident.status) {
        await recordAudit({
          actor: actor._id,
          action: "INCIDENT_STATUS_CHANGED",
          entityType: "Incident",
          entityId: incident._id,
          details: { from: previousStatus, to: incident.status },
          session,
        });
      }
    });
  } finally {
    await session.endSession();
  }
  return incident;
}

const allowedTransitions = {
  Open: ["Assigned"],
  Assigned: ["In Progress"],
  "In Progress": ["Resolved"],
  Resolved: ["Closed"],
  Closed: [],
};

async function updateIncidentStatus(id, { status, resolutionDetails }, actor) {
  const session = await mongoose.startSession();
  let incident;
  try {
    await session.withTransaction(async () => {
      incident = await findAccessibleIncident(id, actor, session);
      if (!isOverseer(actor) && incident.assignedTo?.toString() !== actor._id.toString()) {
        throw new AppError("Only assigned Developers may change incident status", 403, "FORBIDDEN");
      }
      if (!allowedTransitions[incident.status].includes(status)) {
        throw new AppError(
          `Incident cannot transition from ${incident.status} to ${status}`,
          409,
          "INVALID_TRANSITION",
        );
      }
      if (status === "Resolved") {
        if (!resolutionDetails?.trim()) {
          throw new AppError("Resolution details are required", 400, "RESOLUTION_REQUIRED");
        }
        incident.resolutionDetails = resolutionDetails.trim();
      }

      const previousStatus = incident.status;
      incident.status = status;
      await incident.save({ session });
      await recordAudit({
        actor: actor._id,
        action: "INCIDENT_STATUS_CHANGED",
        entityType: "Incident",
        entityId: incident._id,
        details: { from: previousStatus, to: status },
        session,
      });
      if (status === "Resolved" || status === "Closed") {
        await recordAudit({
          actor: actor._id,
          action: status === "Resolved" ? "INCIDENT_RESOLVED" : "INCIDENT_CLOSED",
          entityType: "Incident",
          entityId: incident._id,
          details: { status },
          session,
        });
      }
    });
  } finally {
    await session.endSession();
  }
  return incident;
}

async function addIncidentComment(id, body, actor) {
  const session = await mongoose.startSession();
  let comment;
  try {
    await session.withTransaction(async () => {
      const incident = await findAccessibleIncident(id, actor, session);
      [comment] = await IncidentComment.create(
        [{ incident: incident._id, author: actor._id, body }],
        { session },
      );
      await recordAudit({
        actor: actor._id,
        action: "INCIDENT_COMMENT_ADDED",
        entityType: "Incident",
        entityId: incident._id,
        details: { commentId: comment._id },
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  return comment.populate("author", "name email role");
}

async function listIncidentComments(id, actor) {
  const incident = await findAccessibleIncident(id, actor);
  return IncidentComment.find({ incident: incident._id })
    .populate("author", "name email role")
    .sort({ createdAt: 1, _id: 1 });
}

module.exports = {
  addIncidentComment,
  assignIncident,
  createIncident,
  getIncident,
  listIncidentComments,
  listIncidents,
  updateIncidentStatus,
  updateIncident,
};
