const express = require("express");
const { z } = require("zod");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const validate = require("../middleware/validate");
const incidentController = require("../controllers/incidentController");

const router = express.Router();
const severity = z.enum(["Critical", "High", "Medium", "Low"]);
const createSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(10000),
  severity,
  priority: severity,
  category: z.string().trim().min(2).max(100),
}).strict();
const updateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(3).max(10000).optional(),
  severity: severity.optional(),
  priority: severity.optional(),
  category: z.string().trim().min(2).max(100).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "At least one incident field is required",
});
const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["Open", "Assigned", "In Progress", "Resolved", "Closed"]).optional(),
  severity: severity.optional(),
  priority: severity.optional(),
  assignedTo: z.string().regex(/^[a-f\d]{24}$/i).optional(),
});
const assignSchema = z.object({
  assigneeId: z.string().regex(/^[a-f\d]{24}$/i),
}).strict();
const statusSchema = z.object({
  status: z.enum(["Open", "Assigned", "In Progress", "Resolved", "Closed"]),
  resolutionDetails: z.string().trim().min(3).max(10000).optional(),
}).strict().superRefine((value, context) => {
  if (value.status === "Resolved" && !value.resolutionDetails) {
    context.addIssue({
      code: "custom",
      path: ["resolutionDetails"],
      message: "Resolution details are required",
    });
  }
  if (value.status !== "Resolved" && value.resolutionDetails !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["resolutionDetails"],
      message: "Resolution details are accepted only when resolving an incident",
    });
  }
});
const commentSchema = z.object({
  body: z.string().trim().min(1).max(5000),
}).strict();

router.use(authenticate);
router.post("/", validate(createSchema), incidentController.create);
router.get("/", validate(querySchema, "query"), incidentController.list);
router.get("/:id/comments", incidentController.listComments);
router.post("/:id/comments", validate(commentSchema), incidentController.addComment);
router.patch("/:id/status", validate(statusSchema), incidentController.updateStatus);
router.get("/:id", incidentController.get);
router.patch("/:id/assign", authorizeRoles("Admin", "Manager"), validate(assignSchema), incidentController.assign);
router.patch("/:id", validate(updateSchema), incidentController.update);

module.exports = router;
