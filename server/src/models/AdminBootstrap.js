const mongoose = require("mongoose");

const adminBootstrapSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "initial-admin-promotion" },
    promotedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

module.exports =
  mongoose.models.AdminBootstrap || mongoose.model("AdminBootstrap", adminBootstrapSchema);
