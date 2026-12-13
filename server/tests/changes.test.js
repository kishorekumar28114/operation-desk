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
const ChangeRequest = require("../src/models/ChangeRequest");
const User = require("../src/models/User");
const { connectTestDatabase, disconnectTestDatabase } = require("./helpers/mongo");

const app = createApp();

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), AuditLog.init(), ChangeRequest.init()]);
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
    passwordHash: "test-hash",
    role,
  });
  return { user, token: jwt.sign({ sub: user.id }, process.env.JWT_ACCESS_SECRET) };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function submitChange(token, overrides = {}) {
  return request(app)
    .post("/api/v1/changes")
    .set(auth(token))
    .send({
      title: "Rotate signing certificate",
      description: "Replace the production signing certificate.",
      reason: "The current certificate is nearing expiration.",
      riskAssessment: "A brief authentication interruption is possible.",
      implementationPlan: "Deploy the replacement during the maintenance window.",
      rollbackPlan: "Restore the prior certificate if validation fails.",
      plannedImplementationDate: "2027-01-15T10:00:00.000Z",
      ...overrides,
    });
}

describe("change request workflow", () => {
  test("submits a complete request with reference, requester and audit record", async () => {
    const developer = await createAccount("Developer");

    const response = await submitChange(developer.token);

    expect(response.status).toBe(201);
    expect(response.body.data.change.reference).toMatch(/^CHG-\d{8}-[A-F0-9]{6}$/);
    expect(response.body.data.change.status).toBe("Submitted");
    expect(response.body.data.change.requestedBy).toBe(developer.user.id);
    await expect(AuditLog.findOne({ action: "CHANGE_REQUEST_SUBMITTED" })).resolves.toBeTruthy();
  });

  test("rejects incomplete submissions and requires authentication", async () => {
    await request(app).post("/api/v1/changes").send({}).expect(401);

    const developer = await createAccount("Developer");
    const invalid = await submitChange(developer.token, { rollbackPlan: "" });
    expect(invalid.status).toBe(400);
  });

  test("restricts Developer visibility to their own change requests", async () => {
    const first = await createAccount("Developer", "change-first@example.com");
    const second = await createAccount("Developer", "change-second@example.com");
    const created = await submitChange(first.token);

    const hidden = await request(app)
      .get(`/api/v1/changes/${created.body.data.change._id}`)
      .set(auth(second.token));
    expect(hidden.status).toBe(404);

    const own = await request(app)
      .get("/api/v1/changes")
      .set(auth(first.token));
    expect(own.body.data.pagination.total).toBe(1);
  });

  test("prevents Developers from reviewing and requesters from self-reviewing", async () => {
    const requester = await createAccount("Developer");
    const reviewerDeveloper = await createAccount("Developer", "change-dev@example.com");
    const change = await submitChange(requester.token);
    const path = `/api/v1/changes/${change.body.data.change._id}/review`;

    const forbidden = await request(app)
      .patch(path)
      .set(auth(reviewerDeveloper.token))
      .send({ status: "Under Review" });
    expect(forbidden.status).toBe(403);

    await User.updateOne({ _id: requester.user._id }, { role: "Manager" });
    const selfReview = await request(app)
      .patch(path)
      .set(auth(requester.token))
      .send({ status: "Under Review" });
    expect(selfReview.status).toBe(403);
    expect(selfReview.body.error.code).toBe("SELF_APPROVAL");
  });

  test("requires a rejection reason and records rejection in history and audit", async () => {
    const developer = await createAccount("Developer");
    const manager = await createAccount("Manager");
    const change = await submitChange(developer.token);
    const path = `/api/v1/changes/${change.body.data.change._id}/review`;

    await request(app)
      .patch(path)
      .set(auth(manager.token))
      .send({ status: "Under Review", comments: "Assessing the risk." })
      .expect(200);

    const missingReason = await request(app)
      .patch(path)
      .set(auth(manager.token))
      .send({ status: "Rejected" });
    expect(missingReason.status).toBe(400);

    const rejected = await request(app)
      .patch(path)
      .set(auth(manager.token))
      .send({ status: "Rejected", rejectionReason: "Rollback plan lacks validation." });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.change.reviewComments).toBe("Rollback plan lacks validation.");

    const history = await request(app)
      .get(`/api/v1/changes/${change.body.data.change._id}/history`)
      .set(auth(developer.token));
    expect(history.body.data.history).toHaveLength(2);
    expect(history.body.data.history[1]).toMatchObject({
      status: "Rejected",
      comments: "Rollback plan lacks validation.",
    });
    await expect(AuditLog.findOne({ action: "CHANGE_REJECTED" })).resolves.toBeTruthy();
  });

  test("approves only after review and blocks further review after a terminal decision", async () => {
    const developer = await createAccount("Developer");
    const admin = await createAccount("Admin");
    const change = await submitChange(developer.token);
    const path = `/api/v1/changes/${change.body.data.change._id}/review`;

    await request(app).patch(path).set(auth(admin.token)).send({ status: "Approved" }).expect(409);
    await request(app).patch(path).set(auth(admin.token)).send({ status: "Under Review" }).expect(200);
    const approved = await request(app)
      .patch(path)
      .set(auth(admin.token))
      .send({ status: "Approved", comments: "Plan reviewed and accepted." });
    expect(approved.status).toBe(200);
    expect(approved.body.data.change.status).toBe("Approved");
    await expect(AuditLog.findOne({ action: "CHANGE_APPROVED" })).resolves.toBeTruthy();

    await request(app)
      .patch(path)
      .set(auth(admin.token))
      .send({ status: "Rejected", rejectionReason: "Changing decision." })
      .expect(409);
  });
});
