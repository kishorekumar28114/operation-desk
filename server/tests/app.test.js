process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";
process.env.CLIENT_URL = "http://localhost:5173";

jest.mock("mongoose", () => ({
  ...jest.requireActual("mongoose"),
  ConnectionStates: { ...jest.requireActual("mongoose").ConnectionStates, connected: 1 },
  connection: { readyState: 0 },
}));

const mongoose = require("mongoose");
const request = require("supertest");
const createApp = require("../src/app");

describe("Express application", () => {
  const app = createApp();

  test("serves the API health endpoint with security headers", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });

  test("reports the database as connected without exposing connection details", async () => {
    mongoose.connection.readyState = mongoose.ConnectionStates.connected;

    const response = await request(app).get("/api/v1/health/db");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "connected" });
    expect(JSON.stringify(response.body)).not.toContain(process.env.MONGODB_URI);
    expect(JSON.stringify(response.body)).not.toContain("operation_desk_test");
  });

  test("reports the database as unavailable when disconnected", async () => {
    mongoose.connection.readyState = 0;

    const response = await request(app).get("/api/v1/health/db");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: "disconnected" });
    expect(JSON.stringify(response.body)).not.toContain(process.env.MONGODB_URI);
  });

  test("allows the configured client origin", async () => {
    const response = await request(app)
      .options("/api/v1/health")
      .set("Origin", process.env.CLIENT_URL)
      .set("Access-Control-Request-Method", "GET");

    expect(response.headers["access-control-allow-origin"]).toBe(process.env.CLIENT_URL);
  });

  test("does not grant CORS access to an unconfigured origin", async () => {
    const response = await request(app)
      .get("/api/v1/health")
      .set("Origin", "https://untrusted.example");

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("uses centralized not-found handling after registered routes", async () => {
    const response = await request(app).get("/api/v1/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: { code: "NOT_FOUND", message: "Route not found" },
    });
  });
});
