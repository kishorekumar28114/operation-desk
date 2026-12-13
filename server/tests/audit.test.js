process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";
process.env.JWT_ACCESS_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";

const jwt = require("jsonwebtoken");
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

async function createAccount(role) {
  const user = await User.create({
    name: `${role} User`,
    email: `${role.toLowerCase()}@audit.example`,
    passwordHash: "test-hash",
    role,
  });
  return { user, token: jwt.sign({ sub: user.id }, process.env.JWT_ACCESS_SECRET) };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

describe("audit log API", () => {
  test("requires authentication and Admin role", async () => {
    await request(app).get("/api/v1/audit-logs").expect(401);

    const manager = await createAccount("Manager");
    const response = await request(app)
      .get("/api/v1/audit-logs")
      .set(auth(manager.token));
    expect(response.status).toBe(403);
  });

  test("allows Admin filtered and paginated read access without sensitive data", async () => {
    const admin = await createAccount("Admin");
    await AuditLog.create([
      {
        actor: admin.user._id,
        action: "INCIDENT_CREATED",
        entityType: "Incident",
        details: { reference: "INC-TEST-1" },
      },
      {
        actor: admin.user._id,
        action: "USER_ROLE_CHANGED",
        entityType: "User",
        details: { role: "Manager" },
      },
    ]);

    const response = await request(app)
      .get("/api/v1/audit-logs?action=INCIDENT_CREATED&page=1&limit=1")
      .set(auth(admin.token));

    expect(response.status).toBe(200);
    expect(response.body.data.logs).toHaveLength(1);
    expect(response.body.data.logs[0].actor.email).toBe(admin.user.email);
    expect(response.body.data.logs[0].details).toEqual({ reference: "INC-TEST-1" });
    expect(response.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1 });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  test("rejects invalid filters and exposes no mutation API", async () => {
    const admin = await createAccount("Admin");

    const invalid = await request(app)
      .get("/api/v1/audit-logs?actor=not-an-id")
      .set(auth(admin.token));
    expect(invalid.status).toBe(400);

    await request(app)
      .patch("/api/v1/audit-logs/some-id")
      .set(auth(admin.token))
      .send({ action: "TAMPERED" })
      .expect(404);
    await request(app)
      .delete("/api/v1/audit-logs/some-id")
      .set(auth(admin.token))
      .expect(404);
  });
});
