const express = require("express");
const { z } = require("zod");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const validate = require("../middleware/validate");
const changeController = require("../controllers/changeController");

const router = express.Router();
const submitSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(10000),
  reason: z.string().trim().min(3).max(5000),
  riskAssessment: z.string().trim().min(3).max(10000),
  implementationPlan: z.string().trim().min(3).max(10000),
  rollbackPlan: z.string().trim().min(3).max(10000),
  plannedImplementationDate: z.coerce.date(),
}).strict();
const listSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(["Submitted", "Under Review", "Approved", "Rejected"]).optional(),
});
const reviewSchema = z.object({
  status: z.enum(["Under Review", "Approved", "Rejected"]),
  comments: z.string().trim().max(5000).optional(),
  rejectionReason: z.string().trim().min(3).max(5000).optional(),
}).strict().superRefine((value, context) => {
  if (value.status === "Rejected" && !value.rejectionReason) {
    context.addIssue({
      code: "custom",
      path: ["rejectionReason"],
      message: "A rejection reason is required",
    });
  }
  if (value.status !== "Rejected" && value.rejectionReason !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["rejectionReason"],
      message: "A rejection reason is accepted only when rejecting a request",
    });
  }
});

router.use(authenticate);
router.post("/", validate(submitSchema), changeController.submit);
router.get("/", validate(listSchema, "query"), changeController.list);
router.get("/:id/history", changeController.history);
router.get("/:id", changeController.get);
router.patch(
  "/:id/review",
  authorizeRoles("Admin", "Manager"),
  validate(reviewSchema),
  changeController.review,
);

module.exports = router;
