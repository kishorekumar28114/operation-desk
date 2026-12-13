process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";
process.env.JWT_ACCESS_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const request = require("supertest");
const createApp = require("../src/app");
const AdminBootstrap = require("../src/models/AdminBootstrap");
const AuditLog = require("../src/models/AuditLog");
const User = require("../src/models/User");
const { promoteFirstAdmin } = require("../src/services/adminPromotionService");
const { connectTestDatabase, disconnectTestDatabase } = require("./helpers/mongo");

const app = createApp();

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), AuditLog.init(), AdminBootstrap.init()]);
}, 120000);

afterAll(async () => {
  await disconnectTestDatabase();
}, 120000);

beforeEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
  );
});

async function createAccount(role, email = `${role.toLowerCase()}@example.com`) {
  const user = await User.create({
    name: `${role} User`,
    email,
    passwordHash: await bcrypt.hash("valid test password", 4),
    role,
  });
  const login = await request(app).post("/api/v1/auth/login").send({
    email,
    password: "valid test password",
  });
  return { user, token: login.body.data.token };
}

describe("user management and role authorization", () => {
  test("requires authentication and denies Developer directory access", async () => {
    const developer = await createAccount("Developer");

    await request(app).get("/api/v1/users").expect(401);
    const response = await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${developer.token}`);
    expect(response.status).toBe(403);
  });

  test("allows Manager directory access without exposing password hashes", async () => {
    const manager = await createAccount("Manager");
    await createAccount("Developer");

    const response = await request(app)
      .get("/api/v1/users?limit=1")
      .set("Authorization", `Bearer ${manager.token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.users).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 2 });
    expect(response.body.data.users[0]).not.toHaveProperty("passwordHash");
  });

  test("permits own profile access and updates but rejects editing another account", async () => {
    const developer = await createAccount("Developer");
    const other = await createAccount("Developer", "other@example.com");
    const auth = { Authorization: `Bearer ${developer.token}` };

    const own = await request(app)
      .get(`/api/v1/users/${developer.user.id}`)
      .set(auth);
    expect(own.status).toBe(200);

    const update = await request(app)
      .patch(`/api/v1/users/${developer.user.id}`)
      .set(auth)
      .send({ name: "Updated Developer" });
    expect(update.status).toBe(200);
    expect(update.body.data.user.name).toBe("Updated Developer");

    const forbidden = await request(app)
      .patch(`/api/v1/users/${other.user.id}`)
      .set(auth)
      .send({ name: "Not Allowed" });
    expect(forbidden.status).toBe(403);
  });

  test("prevents role escalation through profile update and restricts role API to Admin", async () => {
    const developer = await createAccount("Developer");
    const manager = await createAccount("Manager");
    const target = await createAccount("Developer", "target@example.com");

    const profileRole = await request(app)
      .patch(`/api/v1/users/${developer.user.id}`)
      .set("Authorization", `Bearer ${developer.token}`)
      .send({ role: "Admin" });
    expect(profileRole.status).toBe(400);

    const managerRoleChange = await request(app)
      .patch(`/api/v1/users/${target.user.id}/role`)
      .set("Authorization", `Bearer ${manager.token}`)
      .send({ role: "Admin" });
    expect(managerRoleChange.status).toBe(403);
  });

  test("allows Admin to change another role, audits it, and prevents self-role change", async () => {
    const admin = await createAccount("Admin");
    const target = await createAccount("Developer", "role-target@example.com");

    const changed = await request(app)
      .patch(`/api/v1/users/${target.user.id}/role`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ role: "Manager" });
    expect(changed.status).toBe(200);
    expect(changed.body.data.user.role).toBe("Manager");
    await expect(AuditLog.findOne({ action: "USER_ROLE_CHANGED", entityId: target.user._id }))
      .resolves.toMatchObject({ details: { role: "Manager" } });

    const selfChange = await request(app)
      .patch(`/api/v1/users/${admin.user.id}/role`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ role: "Developer" });
    expect(selfChange.status).toBe(403);
    expect(selfChange.body.error.code).toBe("SELF_ROLE_CHANGE");
  });

  test("promotes exactly one existing account using the one-time bootstrap service", async () => {
    const user = await User.create({
      name: "Initial Admin",
      email: "initial-admin@example.com",
      passwordHash: await bcrypt.hash("valid test password", 4),
    });

    const promoted = await promoteFirstAdmin(user.email);
    expect(promoted.role).toBe("Admin");
    await expect(AdminBootstrap.findById("initial-admin-promotion")).resolves.toHaveProperty(
      "promotedUser",
      user._id,
    );
    await expect(AuditLog.findOne({ action: "INITIAL_ADMIN_PROMOTED", entityId: user._id }))
      .resolves.toBeTruthy();

    await expect(promoteFirstAdmin(user.email)).rejects.toMatchObject({
      code: "BOOTSTRAP_USED",
      statusCode: 409,
    });
  });
});
