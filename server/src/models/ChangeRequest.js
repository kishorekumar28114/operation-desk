const mongoose = require("mongoose");

const reviewHistorySchema = new mongoose.Schema(
  {
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["Under Review", "Approved", "Rejected"], required: true },
    comments: { type: String, trim: true, maxlength: 5000, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const changeRequestSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true, immutable: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, required: true, trim: true, minlength: 3, maxlength: 10000 },
    reason: { type: String, required: true, trim: true, minlength: 3, maxlength: 5000 },
    riskAssessment: { type: String, required: true, trim: true, minlength: 3, maxlength: 10000 },
    implementationPlan: { type: String, required: true, trim: true, minlength: 3, maxlength: 10000 },
    rollbackPlan: { type: String, required: true, trim: true, minlength: 3, maxlength: 10000 },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: {
      type: String,
      enum: ["Submitted", "Under Review", "Approved", "Rejected"],
      default: "Submitted",
      required: true,
      index: true,
    },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewComments: { type: String, trim: true, maxlength: 5000, default: "" },
    plannedImplementationDate: { type: Date, required: true },
    reviewHistory: { type: [reviewHistorySchema], default: [] },
  },
  { timestamps: true },
);

changeRequestSchema.index({ status: 1, createdAt: -1 });
changeRequestSchema.index({ requestedBy: 1, createdAt: -1 });

module.exports =
  mongoose.models.ChangeRequest || mongoose.model("ChangeRequest", changeRequestSchema);
