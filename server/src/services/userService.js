const mongoose = require("mongoose");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { recordAudit } = require("./auditService");

const ROLES = ["Admin", "Manager", "Developer"];
const MAX_PAGE_SIZE = 100;

function paginationOptions(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

async function listUsers(query) {
  const { page, limit, skip } = paginationOptions(query);
  const [users, total] = await Promise.all([
    User.find().sort({ createdAt: -1, _id: 1 }).skip(skip).limit(limit),
    User.countDocuments(),
  ]);
  return { users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getUser(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }
  const user = await User.findById(id);
  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  return user;
}

async function updateOwnProfile(id, updates) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  try {
    const user = await User.findByIdAndUpdate(id, updates, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
    return user;
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("An account with this email already exists", 409, "EMAIL_IN_USE");
    }
    throw error;
  }
}

async function changeUserRole(actorId, targetId, role) {
  if (actorId === targetId) {
    throw new AppError("Administrators cannot change their own role", 403, "SELF_ROLE_CHANGE");
  }
  if (!ROLES.includes(role)) throw new AppError("Invalid role", 400, "INVALID_ROLE");
  if (!mongoose.isValidObjectId(targetId)) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  const session = await mongoose.startSession();
  let updatedUser;
  try {
    await session.withTransaction(async () => {
      updatedUser = await User.findByIdAndUpdate(
        targetId,
        { role },
        { returnDocument: "after", runValidators: true, session },
      );
      if (!updatedUser) throw new AppError("User not found", 404, "USER_NOT_FOUND");
      await recordAudit({
        actor: actorId,
        action: "USER_ROLE_CHANGED",
        entityType: "User",
        entityId: updatedUser._id,
        details: { role },
        session,
      });
    });
  } finally {
    await session.endSession();
  }
  return updatedUser;
}

module.exports = { changeUserRole, getUser, listUsers, updateOwnProfile };
