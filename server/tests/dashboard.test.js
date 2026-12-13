process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";
process.env.JWT_ACCESS_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";

const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const createApp = require("../src/app");
const ChangeRequest = require("../src/models/ChangeRequest");
const Incident = require("../src/models/Incident");
const User = require("../src/models/User");
const { connectTestDatabase, disconnectTestDatabase } = require("./helpers/mongo");

const app = createApp();

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), Incident.init(), ChangeRequest.init()]);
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
    email: `${role.toLowerCase()}@dashboard.example`,
    passwordHash: "test-hash",
    role,
  });
  return { token: jwt.sign({ sub: user.id }, process.env.JWT_ACCESS_SECRET) };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

describe("dashboard summary", () => {
  test("requires Manager or Admin authorization", async () => {
    await request(app).get("/api/v1/dashboard/summary").expect(401);

    const developer = await createAccount("Developer");
    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set(auth(developer.token));
    expect(response.status).toBe(403);
  });

  test("aggregates incident and change statistics from MongoDB", async () => {
    const manager = await createAccount("Manager");
    await createAccount("Developer");
    const developer = await User.findOne({ role: "Developer" });

    await Incident.create([
      {
        reference: "INC-DASH-1",
        title: "Incident one",
        description: "Test incident one",
        severity: "Critical",
        priority: "High",
        status: "Open",
        category: "Test",
        reportedBy: developer._id,
      },
      {
        reference: "INC-DASH-2",
        title: "Incident two",
        description: "Test incident two",
        severity: "High",
        priority: "Medium",
        status: "In Progress",
        category: "Test",
        reportedBy: developer._id,
      },
      {
        reference: "INC-DASH-3",
        title: "Incident three",
        description: "Test incident three",
        severity: "Medium",
        priority: "Low",
        status: "Resolved",
        category: "Test",
        reportedBy: developer._id,
      },
      {
        reference: "INC-DASH-4",
        title: "Incident four",
        description: "Test incident four",
        severity: "Low",
        priority: "Low",
        status: "Closed",
        category: "Test",
        reportedBy: developer._id,
      },
    ]);
    await ChangeRequest.create([
      {
        reference: "CHG-DASH-1",
        title: "Change one",
        description: "Description one",
        reason: "Reason one",
        riskAssessment: "Risk one",
        implementationPlan: "Plan one",
        rollbackPlan: "Rollback one",
        requestedBy: developer._id,
        plannedImplementationDate: new Date("2027-01-15"),
        status: "Submitted",
      },
      {
        reference: "CHG-DASH-2",
        title: "Change two",
        description: "Description two",
        reason: "Reason two",
        riskAssessment: "Risk two",
        implementationPlan: "Plan two",
        rollbackPlan: "Rollback two",
        requestedBy: developer._id,
        plannedImplementationDate: new Date("2027-01-16"),
        status: "Under Review",
      },
      {
        reference: "CHG-DASH-3",
        title: "Change three",
        description: "Description three",
        reason: "Reason three",
        riskAssessment: "Risk three",
        implementationPlan: "Plan three",
        rollbackPlan: "Rollback three",
        requestedBy: developer._id,
        plannedImplementationDate: new Date("2027-01-17"),
        status: "Approved",
      },
      {
        reference: "CHG-DASH-4",
        title: "Change four",
        description: "Description four",
        reason: "Reason four",
        riskAssessment: "Risk four",
        implementationPlan: "Plan four",
        rollbackPlan: "Rollback four",
        requestedBy: developer._id,
        plannedImplementationDate: new Date("2027-01-18"),
        status: "Rejected",
      },
    ]);

    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set(auth(manager.token));
    expect(response.status).toBe(200);
    expect(response.body.data.incidents).toMatchObject({
      total: 4,
      open: 1,
      inProgress: 1,
      resolved: 1,
      critical: 1,
    });
    expect(response.body.data.incidents.bySeverity).toEqual([
      { severity: "Critical", count: 1 },
      { severity: "High", count: 1 },
      { severity: "Medium", count: 1 },
      { severity: "Low", count: 1 },
    ]);
    expect(response.body.data.incidents.byStatus).toEqual([
      { status: "Open", count: 1 },
      { status: "Assigned", count: 0 },
      { status: "In Progress", count: 1 },
      { status: "Resolved", count: 1 },
      { status: "Closed", count: 1 },
    ]);
    expect(response.body.data.changes).toMatchObject({ total: 4, pending: 2 });
  });

  test("returns zero counts for an empty database", async () => {
    const admin = await createAccount("Admin");
    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set(auth(admin.token));

    expect(response.status).toBe(200);
    expect(response.body.data.incidents.total).toBe(0);
    expect(response.body.data.incidents.critical).toBe(0);
    expect(response.body.data.changes).toMatchObject({ total: 0, pending: 0 });
  });
});
