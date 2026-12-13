process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.CLIENT_URL = "http://localhost:5173";

const express = require("express");
const request = require("supertest");
const { z } = require("zod");
const { errorHandler, notFoundHandler } = require("../src/middleware/errorHandler");
const validate = require("../src/middleware/validate");
const AppError = require("../src/utils/AppError");

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.post(
    "/validated",
    validate(z.object({ name: z.string().min(2) })),
    (req, res) => res.status(200).json({ data: req.validated.body }),
  );
  app.get(
    "/validated-query",
    validate(z.object({ page: z.coerce.number().int().positive() }), "query"),
    (req, res) => res.status(200).json({ data: req.validated.query }),
  );
  app.get(
    "/validated-params/:id",
    validate(z.object({ id: z.string().uuid() }), "params"),
    (req, res) => res.status(200).json({ data: req.validated.params }),
  );
  app.get(
    "/validated-defaults",
    validate(
      z.object({
        page: z.coerce.number().int().positive().default(1),
        sort: z.string().default("createdAt"),
      }),
      "query",
    ),
    (req, res) => res.status(200).json({ data: req.validated.query }),
  );
  app.get("/known-error", (req, res, next) => {
    next(new AppError("Resource not found", 404, "RESOURCE_NOT_FOUND"));
  });
  app.get("/unexpected-error", (req, res, next) => {
    next(new Error("sensitive internal details"));
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe("request validation and error middleware", () => {
  const app = createTestApp();

  test("passes parsed valid request data to the route", async () => {
    const response = await request(app).post("/validated").send({ name: "OpsDesk" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { name: "OpsDesk" } });
  });

  test("returns safe field details for invalid input without echoing submitted values", async () => {
    const response = await request(app).post("/validated").send({ name: "x" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: [{ field: "name", message: "Invalid value" }],
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('"x"');
  });

  test("validates query parameters and rejects invalid values", async () => {
    const response = await request(app).get("/validated-query?page=zero");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual([{ field: "page", message: "Invalid value" }]);
  });

  test("validates route parameters and rejects invalid values", async () => {
    const response = await request(app).get("/validated-params/not-a-uuid");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual([{ field: "id", message: "Invalid value" }]);
  });

  test("passes Zod transformations and defaults to the route", async () => {
    const transformed = await request(app).get("/validated-query?page=3");
    const defaults = await request(app).get("/validated-defaults");

    expect(transformed.status).toBe(200);
    expect(transformed.body.data.page).toBe(3);
    expect(defaults.status).toBe(200);
    expect(defaults.body.data).toEqual({ page: 1, sort: "createdAt" });
  });

  test("rejects unsupported validation sources immediately", () => {
    expect(() => validate(z.object({}), "headers")).toThrow(
      "Unsupported validation source: headers",
    );
  });

  test("returns a consistent not-found response for unknown routes", async () => {
    const response = await request(app).get("/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: { code: "NOT_FOUND", message: "Route not found" },
    });
  });

  test("maps malformed JSON to a safe client error", async () => {
    const response = await request(app)
      .post("/validated")
      .set("Content-Type", "application/json")
      .send('{"name":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
    expect(response.body.error.message).toBe("Malformed JSON request body");
  });

  test("preserves known application error status and code", async () => {
    const response = await request(app).get("/known-error");

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({
      code: "RESOURCE_NOT_FOUND",
      message: "Resource not found",
    });
  });

  test("does not expose unexpected error details or stack traces", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const response = await request(app).get("/unexpected-error");
    consoleError.mockRestore();

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" },
    });
    expect(JSON.stringify(response.body)).not.toContain("sensitive internal details");
    expect(JSON.stringify(response.body)).not.toContain("stack");
  });

  test("does not log unexpected error objects in production", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await request(app).get("/unexpected-error");

      expect(response.status).toBe(500);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
      process.env.NODE_ENV = previousNodeEnv;
    }
  });
});
