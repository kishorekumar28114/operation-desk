const mongoose = require("mongoose");
const AdminBootstrap = require("../models/AdminBootstrap");
const AuditLog = require("../models/AuditLog");
const User = require("../models/User");
const AppError = require("../utils/AppError");

async function promoteFirstAdmin(email) {
  const session = await mongoose.startSession();
  let promotedUser;

  try {
    await session.withTransaction(async () => {
      const alreadyUsed = await AdminBootstrap.exists({ _id: "initial-admin-promotion" }).session(session);
      const adminExists = await User.exists({ role: "Admin" }).session(session);

      if (alreadyUsed || adminExists) {
        throw new AppError("Initial administrator promotion has already been used", 409, "BOOTSTRAP_USED");
      }

      promotedUser = await User.findOneAndUpdate(
        { email: email.toLowerCase().trim() },
        { role: "Admin" },
        { returnDocument: "after", runValidators: true, session },
      );
      if (!promotedUser) {
        throw new AppError("No account exists for the supplied email", 404, "USER_NOT_FOUND");
      }

      await AdminBootstrap.create(
        [{ _id: "initial-admin-promotion", promotedUser: promotedUser._id }],
        { session },
      );
      await AuditLog.create(
        [{
          actor: null,
          action: "INITIAL_ADMIN_PROMOTED",
          entityType: "User",
          entityId: promotedUser._id,
          details: { email: promotedUser.email, source: "bootstrap-cli" },
        }],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return promotedUser;
}

module.exports = { promoteFirstAdmin };
