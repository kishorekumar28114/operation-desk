const mongoose = require("mongoose");

const incidentSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, required: true, trim: true, minlength: 3, maxlength: 10000 },
    severity: { type: String, enum: ["Critical", "High", "Medium", "Low"], required: true },
    priority: { type: String, enum: ["Critical", "High", "Medium", "Low"], required: true },
    status: {
      type: String,
      enum: ["Open", "Assigned", "In Progress", "Resolved", "Closed"],
      default: "Open",
      required: true,
    },
    category: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    resolutionDetails: { type: String, trim: true, maxlength: 10000, default: "" },
  },
  { timestamps: true },
);

incidentSchema.index({ status: 1, severity: 1, priority: 1, assignedTo: 1 });
incidentSchema.index({ createdAt: -1 });

module.exports = mongoose.models.Incident || mongoose.model("Incident", incidentSchema);
