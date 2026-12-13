const express = require("express");
const { z } = require("zod");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const validate = require("../middleware/validate");
const userController = require("../controllers/userController");

const router = express.Router();
const idParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });
const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "At least one profile field is required",
});
const roleSchema = z.object({
  role: z.enum(["Admin", "Manager", "Developer"]),
});
const querySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

router.get("/", authenticate, authorizeRoles("Admin", "Manager"), validate(querySchema, "query"), userController.list);
router.get("/:id", authenticate, validate(idParams, "params"), userController.get);
router.patch(
  "/:id",
  authenticate,
  validate(idParams, "params"),
  validate(profileSchema),
  userController.updateOwn,
);
router.patch(
  "/:id/role",
  authenticate,
  authorizeRoles("Admin"),
  validate(idParams, "params"),
  validate(roleSchema),
  userController.changeRole,
);

module.exports = router;
