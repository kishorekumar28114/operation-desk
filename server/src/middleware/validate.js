const AppError = require("../utils/AppError");

function validate(schema, source = "body") {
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
