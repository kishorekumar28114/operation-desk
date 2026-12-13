const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const authController = require("../controllers/authController");
const authenticate = require("../middleware/authenticate");
const validate = require("../middleware/validate");

const router = express.Router();
const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  ...credentialsSchema.shape,
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post("/register", validate(registerSchema), authController.register);
router.post("/login", loginLimiter, validate(credentialsSchema), authController.login);
router.get("/me", authenticate, authController.me);

module.exports = router;
