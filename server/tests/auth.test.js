process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";
process.env.JWT_ACCESS_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const request = require("supertest");
const createApp = require("../src/app");
const AuditLog = require("../src/models/AuditLog");
const User = require("../src/models/User");
const { connectTestDatabase, disconnectTestDatabase } = require("./helpers/mongo");

const app = createApp();

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), AuditLog.init()]);
}, 120000);

afterAll(async () => {
  await disconnectTestDatabase();
}, 120000);

beforeEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
  );
});

describe("authentication API", () => {
  test("registers as Developer, hashes the password, and writes an audit event", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "First Developer",
      email: "DEV@example.com",
      password: "correct horse battery staple",
      role: "Admin",
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe("Developer");
    expect(response.body.data.user.email).toBe("dev@example.com");
    expect(response.body.data.user).not.toHaveProperty("passwordHash");

    const user = await User.findOne({ email: "dev@example.com" }).select("+passwordHash");
    expect(user.passwordHash).not.toBe("correct horse battery staple");
    await expect(bcrypt.compare("correct horse battery staple", user.passwordHash)).resolves.toBe(true);
    await expect(AuditLog.findOne({ action: "USER_REGISTERED", entityId: user._id })).resolves.toBeTruthy();
  });

  test("rejects duplicate registration with a conflict response", async () => {
    const details = {
      name: "Duplicate User",
      email: "duplicate@example.com",
      password: "a secure password",
    };
    await request(app).post("/api/v1/auth/register").send(details).expect(201);

    const response = await request(app).post("/api/v1/auth/register").send(details);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_IN_USE");
  });

  test("logs in with valid credentials and rejects invalid credentials", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Login User",
      email: "login@example.com",
      password: "valid password",
    }).expect(201);

    const login = await request(app).post("/api/v1/auth/login").send({
      email: "LOGIN@example.com",
      password: "valid password",
    });
    expect(login.status).toBe(200);
    expect(login.body.data.token).toEqual(expect.any(String));
    expect(login.body.data.user).not.toHaveProperty("passwordHash");

    const invalid = await request(app).post("/api/v1/auth/login").send({
      email: "login@example.com",
      password: "wrong password",
    });
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  test("protects /me and returns the current user's safe profile", async () => {
    const registration = await request(app).post("/api/v1/auth/register").send({
      name: "Me User",
      email: "me@example.com",
      password: "valid password",
    });
    const token = (await request(app).post("/api/v1/auth/login").send({
      email: "me@example.com",
      password: "valid password",
    })).body.data.token;

    await request(app).get("/api/v1/auth/me").expect(401);
    await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer invalid.token.value")
      .expect(401);

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.user._id).toBe(registration.body.data.user._id);
    expect(response.body.data.user).not.toHaveProperty("passwordHash");
    expect(response.body.data.user).not.toHaveProperty("token");
  });
});
