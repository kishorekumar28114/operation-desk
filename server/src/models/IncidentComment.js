const mongoose = require("mongoose");

const incidentCommentSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Incident",
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 5000,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

incidentCommentSchema.index({ incident: 1, createdAt: 1 });

module.exports =
  mongoose.models.IncidentComment ||
  mongoose.model("IncidentComment", incidentCommentSchema);
