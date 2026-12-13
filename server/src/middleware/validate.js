const AppError = require("../utils/AppError");

const allowedSources = ["body", "params", "query"];

function validate(schema, source = "body") {
  if (!allowedSources.includes(source)) {
    throw new Error(`Unsupported validation source: ${source}`);
  }

  return async function validateRequest(req, res, next) {
    try {
      const result = await schema.safeParseAsync(req[source]);

      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: "Invalid value",
        }));

        throw new AppError("Request validation failed", 400, "VALIDATION_ERROR", details);
      }

      req.validated = {
        ...req.validated,
        [source]: result.data,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = validate;
