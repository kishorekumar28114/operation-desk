const cors = require("cors");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const helmet = require("helmet");
const mongoose = require("mongoose");
const env = require("./config/env");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const incidentRoutes = require("./routes/incidentRoutes");
const changeRoutes = require("./routes/changeRoutes");
const auditRoutes = require("./routes/auditRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, !origin || origin === env.clientUrl);
      },
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    "/api/v1",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 100,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );

  app.get("/api/v1/health", (req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.get("/api/v1/health/db", (req, res) => {
    const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;

    res.status(connected ? 200 : 503).json({
      status: connected ? "connected" : "disconnected",
    });
  });

  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/users", userRoutes);
  app.use("/api/v1/incidents", incidentRoutes);
  app.use("/api/v1/changes", changeRoutes);
  app.use("/api/v1/audit-logs", auditRoutes);
  app.use("/api/v1/dashboard", dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
