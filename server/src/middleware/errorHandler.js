const AppError = require("../utils/AppError");

function notFoundHandler(req, res, next) {
  next(new AppError("Route not found", 404, "NOT_FOUND"));
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error?.type === "entity.parse.failed") {
    error = new AppError("Malformed JSON request body", 400, "INVALID_JSON");
  }

  const isOperational = error instanceof AppError;
  const statusCode = isOperational ? error.statusCode : 500;
  const response = {
    success: false,
    error: {
      code: isOperational ? error.code : "INTERNAL_SERVER_ERROR",
      message: isOperational ? error.message : "Internal server error",
    },
  };

  if (isOperational && error.details !== undefined) {
    response.error.details = error.details;
  }

  if (!isOperational && process.env.NODE_ENV !== "production") {
    console.error("Unhandled request error:", error);
  }

  return res.status(statusCode).json(response);
}

module.exports = { notFoundHandler, errorHandler };
