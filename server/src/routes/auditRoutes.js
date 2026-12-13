const express = require("express");
const { z } = require("zod");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const validate = require("../middleware/validate");
const auditController = require("../controllers/auditController");

const router = express.Router();
const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  action: z.string().trim().min(1).max(100).optional(),
  entityType: z.string().trim().min(1).max(100).optional(),
  actor: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  entityId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).strict().refine(
  (value) => !value.from || !value.to || value.from <= value.to,
  { message: "from must be earlier than or equal to to" },
);

router.get("/", authenticate, authorizeRoles("Admin"), validate(querySchema, "query"), auditController.list);

module.exports = router;
