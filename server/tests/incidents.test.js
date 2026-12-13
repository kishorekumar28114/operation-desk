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
const Incident = require("../src/models/Incident");
const IncidentComment = require("../src/models/IncidentComment");
const User = require("../src/models/User");
const { connectTestDatabase, disconnectTestDatabase } = require("./helpers/mongo");

const app = createApp();

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), AuditLog.init(), Incident.init(), IncidentComment.init()]);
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
  const token = jwt.sign({ sub: user.id }, process.env.JWT_ACCESS_SECRET);
  return { user, token };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function createIncident(token, details = {}) {
  return request(app)
    .post("/api/v1/incidents")
    .set(auth(token))
    .send({
      title: details.title || "Database latency",
      description: details.description || "The primary database is responding slowly.",
      severity: details.severity || "High",
      priority: details.priority || "High",
      category: details.category || "Database",
    });
}

describe("incident creation, visibility, updates and assignment", () => {
  test("creates an Open incident with a generated reference and audit record", async () => {
    const developer = await createAccount("Developer");

    const response = await createIncident(developer.token);

    expect(response.status).toBe(201);
    expect(response.body.data.incident.reference).toMatch(/^INC-\d{8}-[A-F0-9]{6}$/);
    expect(response.body.data.incident.status).toBe("Open");
    expect(response.body.data.incident.reportedBy).toBe(developer.user.id);
    await expect(AuditLog.findOne({ action: "INCIDENT_CREATED" })).resolves.toBeTruthy();
  });

  test("rejects unauthenticated and invalid incident requests", async () => {
    await request(app).post("/api/v1/incidents").send({}).expect(401);

    const developer = await createAccount("Developer");
    const invalid = await createIncident(developer.token, { severity: "Urgent" });
    expect(invalid.status).toBe(400);
  });

  test("filters, searches and paginates visible incidents", async () => {
    const developer = await createAccount("Developer");
    expect((await createIncident(developer.token, {
      title: "Database primary failure",
      severity: "Critical",
    })).status).toBe(201);
    expect((await createIncident(developer.token, {
      title: "Email delivery delay",
      severity: "Low",
    })).status).toBe(201);

    const response = await request(app)
      .get("/api/v1/incidents?severity=Critical&search=primary&page=1&limit=1")
      .set(auth(developer.token));

    expect(response.status).toBe(200);
    expect(response.body.data.incidents).toHaveLength(1);
    expect(response.body.data.incidents[0].title).toBe("Database primary failure");
    expect(response.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1 });
  });

  test("limits Developer reads to incidents they reported or are assigned", async () => {
    const first = await createAccount("Developer", "first@example.com");
    const second = await createAccount("Developer", "second@example.com");
    const incident = await createIncident(first.token);

    const hidden = await request(app)
      .get(`/api/v1/incidents/${incident.body.data.incident._id}`)
      .set(auth(second.token));
    expect(hidden.status).toBe(404);

    const ownList = await request(app).get("/api/v1/incidents").set(auth(first.token));
    expect(ownList.body.data.pagination.total).toBe(1);
  });

  test("allows Managers to assign only to Developers and records assignment", async () => {
    const manager = await createAccount("Manager");
    const developer = await createAccount("Developer", "assignee@example.com");
    const notDeveloper = await createAccount("Manager", "other-manager@example.com");
    const incident = await createIncident(manager.token);

    const assigned = await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident._id}/assign`)
      .set(auth(manager.token))
      .send({ assigneeId: developer.user.id });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.incident.status).toBe("Assigned");
    expect(assigned.body.data.incident.assignedTo).toBe(developer.user.id);
    await expect(AuditLog.findOne({ action: "INCIDENT_ASSIGNED" })).resolves.toBeTruthy();

    const invalidAssignee = await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident._id}/assign`)
      .set(auth(manager.token))
      .send({ assigneeId: notDeveloper.user.id });
    expect(invalidAssignee.status).toBe(400);
  });

  test("denies Developer assignment and allows only assigned Developer updates", async () => {
    const manager = await createAccount("Manager");
    const assignedDeveloper = await createAccount("Developer", "assigned@example.com");
    const reporterDeveloper = await createAccount("Developer", "reporter@example.com");
    const incident = await createIncident(reporterDeveloper.token);

    const forbiddenAssignment = await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident._id}/assign`)
      .set(auth(reporterDeveloper.token))
      .send({ assigneeId: assignedDeveloper.user.id });
    expect(forbiddenAssignment.status).toBe(403);

    await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident._id}/assign`)
      .set(auth(manager.token))
      .send({ assigneeId: assignedDeveloper.user.id })
      .expect(200);

    const allowed = await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident._id}`)
      .set(auth(assignedDeveloper.token))
      .send({ title: "Updated by assigned developer" });
    expect(allowed.status).toBe(200);

    const denied = await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident._id}`)
      .set(auth(reporterDeveloper.token))
      .send({ title: "Not assigned" });
    expect(denied.status).toBe(403);
    await expect(AuditLog.findOne({ action: "INCIDENT_UPDATED" })).resolves.toBeTruthy();
  });

  test("allows Managers/Admins to update and returns not found for missing incidents", async () => {
    const admin = await createAccount("Admin");
    const incident = await createIncident(admin.token);
    const updated = await request(app)
      .patch(`/api/v1/incidents/${incident.body.data.incident.reference}`)
      .set(auth(admin.token))
      .send({ category: "Infrastructure" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.incident.category).toBe("Infrastructure");

    const missing = await request(app)
      .get("/api/v1/incidents/INC-UNKNOWN")
      .set(auth(admin.token));
    expect(missing.status).toBe(404);
  });

  test("enforces lifecycle transitions and requires resolution details", async () => {
    const manager = await createAccount("Manager");
    const developer = await createAccount("Developer", "lifecycle@example.com");
    const incident = await createIncident(manager.token);
    const incidentId = incident.body.data.incident._id;

    await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set(auth(manager.token))
      .send({ status: "Resolved", resolutionDetails: "Resolved directly" })
      .expect(409);

    await request(app)
      .patch(`/api/v1/incidents/${incidentId}/assign`)
      .set(auth(manager.token))
      .send({ assigneeId: developer.user.id })
      .expect(200);
    await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set(auth(developer.token))
      .send({ status: "Closed" })
      .expect(409);
    await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set(auth(developer.token))
      .send({ status: "In Progress" })
      .expect(200);
    await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set(auth(developer.token))
      .send({ status: "Resolved" })
      .expect(400);

    const resolved = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set(auth(developer.token))
      .send({ status: "Resolved", resolutionDetails: "Database primary recovered." });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.incident.resolutionDetails).toBe("Database primary recovered.");

    const closed = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set(auth(manager.token))
      .send({ status: "Closed" });
    expect(closed.status).toBe(200);
    expect(closed.body.data.incident.status).toBe("Closed");
    expect(await AuditLog.countDocuments({ action: "INCIDENT_STATUS_CHANGED" })).toBe(4);
    await expect(AuditLog.findOne({ action: "INCIDENT_RESOLVED" })).resolves.toBeTruthy();
    await expect(AuditLog.findOne({ action: "INCIDENT_CLOSED" })).resolves.toBeTruthy();
  });

  test("allows comments only for users who can access the incident", async () => {
    const reporter = await createAccount("Developer", "comment-reporter@example.com");
    const outsider = await createAccount("Developer", "comment-outsider@example.com");
    const incident = await createIncident(reporter.token);
    const incidentId = incident.body.data.incident._id;

    const created = await request(app)
      .post(`/api/v1/incidents/${incidentId}/comments`)
      .set(auth(reporter.token))
      .send({ body: "I can reproduce this issue." });
    expect(created.status).toBe(201);
    expect(created.body.data.comment.author.email).toBe(reporter.user.email);
    expect(created.body.data.comment).not.toHaveProperty("passwordHash");

    const comments = await request(app)
      .get(`/api/v1/incidents/${incidentId}/comments`)
      .set(auth(reporter.token));
    expect(comments.status).toBe(200);
    expect(comments.body.data.comments).toHaveLength(1);

    const forbidden = await request(app)
      .get(`/api/v1/incidents/${incidentId}/comments`)
      .set(auth(outsider.token));
    expect(forbidden.status).toBe(404);
    expect(await AuditLog.countDocuments({ action: "INCIDENT_COMMENT_ADDED" })).toBe(1);
    expect(await IncidentComment.countDocuments({ incident: incidentId })).toBe(1);
  });
});
