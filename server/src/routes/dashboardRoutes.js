const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeRoles = require("../middleware/authorizeRoles");
const dashboardController = require("../controllers/dashboardController");

const router = express.Router();

router.get("/summary", authenticate, authorizeRoles("Admin", "Manager"), dashboardController.summary);

module.exports = router;
