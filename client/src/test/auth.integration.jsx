import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { createRequire } from "node:module";
import App from "../App.jsx";
import { apiClient } from "../api/client.js";
import { TOKEN_KEY } from "../api/client.js";
import { registerAccount } from "../api/auth.js";
import { fetchDashboardSummary } from "../api/dashboard.js";
import { fetchIncidentComments, fetchIncidents } from "../api/incidents.js";
import { createChange, fetchChangeHistory, fetchChanges, reviewChange } from "../api/changes.js";
import { changeUserRole, fetchUser, fetchUsers, updateUserProfile } from "../api/users.js";
import { fetchAuditLogs } from "../api/auditLogs.js";

const require = createRequire(import.meta.url);
let app;
let server;
let createApp;
let User;
let Incident;
let ChangeRequest;
let AuditLog;
let DashboardService;
let IncidentService;
let ChangeService;
let UserService;
let AuditQueryService;
let incidentSeed = 0;
let incidentTestUser;
let changeTestUser;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_client_test";
  process.env.JWT_ACCESS_SECRET = "client-integration-test-secret-at-least-32-characters";
  process.env.JWT_ACCESS_EXPIRES_IN = "1h";
  process.env.CLIENT_URL = "http://localhost:5173";

  createApp = require("../../../server/src/app.js");
  const mongoose = require("mongoose");
  const { connectTestDatabase } = require("../../../server/tests/helpers/mongo.js");
  User = require("../../../server/src/models/User.js");
  Incident = require("../../../server/src/models/Incident.js");
  ChangeRequest = require("../../../server/src/models/ChangeRequest.js");
  AuditLog = require("../../../server/src/models/AuditLog.js");
  DashboardService = require("../../../server/src/services/dashboardService.js");
  IncidentService = require("../../../server/src/services/incidentService.js");
  ChangeService = require("../../../server/src/services/changeService.js");
  UserService = require("../../../server/src/services/userService.js");
  AuditQueryService = require("../../../server/src/services/auditQueryService.js");
  await connectTestDatabase();
  await Promise.all([User.init(), Incident.init(), ChangeRequest.init(), AuditLog.init()]);

  globalThis.testMongoose = mongoose;
}, 120000);

beforeEach(async () => {
  await Promise.all(
    Object.values(globalThis.testMongoose.connection.collections)
      .map((collection) => collection.deleteMany({})),
  );
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  app = createApp();
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  apiClient.defaults.baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

afterAll(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  const { disconnectTestDatabase } = require("../../../server/tests/helpers/mongo.js");
  await disconnectTestDatabase();
}, 120000);

function renderApp(initialEntry = "/login") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
    </MemoryRouter>,
  );
}

async function registerAndSignIn(user, email = "developer@example.com") {
  const actor = userEvent.setup();
  await registerAccount({
    name: user.name,
    email,
    password: "valid integration password",
  });
  renderApp("/login");
  await actor.type(screen.getByLabelText("Email address"), email);
  await actor.type(screen.getByLabelText("Password"), "valid integration password");
  await actor.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText(`Signed in as ${email}`)).toBeInTheDocument();
  return actor;
}

describe("frontend authentication against the Express API", () => {
  it("registers, logs in, restores the session after remount, and logs out", async () => {
    const actor = await registerAndSignIn({ name: "Integration Developer" });
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    expect(token).toEqual(expect.any(String));
    expect(await screen.findByText("Signed in as developer@example.com")).toBeInTheDocument();
    expect(screen.queryByText("Audit logs")).not.toBeInTheDocument();

    cleanup();
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Dashboard access restricted" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(TOKEN_KEY)).toBe(token);

    await actor.click(screen.getAllByRole("button", { name: "Sign out" })[0]);
    expect(await screen.findByRole("heading", { name: "Sign in to OpsDesk" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  async function setCurrentUserRole(role, email) {
    await User.updateOne({ email }, { role });
    cleanup();
    renderApp("/");
  }

  async function seedDashboardRecords(email) {
    const reporter = await User.findOne({ email });
    await Incident.create([
      {
        reference: `INC-${roleSafe(email)}-1`,
        title: "Production incident",
        description: "A measured dashboard integration incident.",
        severity: "Critical",
        priority: "High",
        status: "Open",
        category: "Integration",
        reportedBy: reporter._id,
      },
      {
        reference: `INC-${roleSafe(email)}-2`,
        title: "Resolved incident",
        description: "A resolved dashboard integration incident.",
        severity: "Low",
        priority: "Low",
        status: "Resolved",
        category: "Integration",
        reportedBy: reporter._id,
      },
    ]);
    await ChangeRequest.create({
      reference: `CHG-${roleSafe(email)}-1`,
      title: "Dashboard test change",
      description: "A dashboard integration change request.",
      reason: "Verify the backend dashboard summary.",
      riskAssessment: "No operational change is performed by this test.",
      implementationPlan: "Insert a test fixture into the in-memory database.",
      rollbackPlan: "The test fixture is removed before the next test.",
      requestedBy: reporter._id,
      plannedImplementationDate: new Date("2027-01-15T10:00:00.000Z"),
      status: "Submitted",
    });
  }

  function roleSafe(email) {
    return email.replace(/[^a-z0-9]/gi, "").toUpperCase();
  }

  async function makeIncident(reporterEmail, details = {}) {
    const reporter = await User.findOne({ email: reporterEmail });
    incidentSeed += 1;
    return Incident.create({
      reference: `INC-CLIENT-${Date.now()}-${incidentSeed}`,
      title: "Integration incident",
      description: "An incident created for client integration coverage.",
      severity: "Medium",
      priority: "Medium",
      status: "Open",
      category: "Integration",
      reportedBy: reporter._id,
      ...details,
    });
  }

  async function makeChange(requesterId, details = {}) {
    incidentSeed += 1;
    return ChangeRequest.create({
      reference: `CHG-CLIENT-${Date.now()}-${incidentSeed}`,
      title: "Integration change request",
      description: "A change request for client integration coverage.",
      reason: "Validate the change workflow using the actual API.",
      riskAssessment: "A short service interruption may occur.",
      implementationPlan: "Apply the change and validate service health.",
      rollbackPlan: "Restore the prior configuration if checks fail.",
      plannedImplementationDate: new Date("2027-01-15T10:00:00.000Z"),
      requestedBy: requesterId,
      status: "Submitted",
      ...details,
    });
  }

  function setAuthUser(user) {
    const jwt = require("jsonwebtoken");
    window.sessionStorage.setItem(TOKEN_KEY, jwt.sign(
      { sub: user._id.toString() },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: "1h" },
    ));
  }

  describe("incident management against the Express API", () => {
    beforeEach(async () => {
      incidentTestUser = await User.create({
        name: "Incident Integration User",
        email: "incident-integration@example.com",
        passwordHash: "integration-test-hash",
        role: "Developer",
      });
      const jwt = require("jsonwebtoken");
      window.sessionStorage.setItem(TOKEN_KEY, jwt.sign(
        { sub: incidentTestUser._id.toString() },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: "1h" },
      ));
    });

    it("lists visible incidents and applies server-side search and filters", async () => {
      const email = incidentTestUser.email;
      await User.updateOne({ _id: incidentTestUser._id }, { role: "Manager" });
      await makeIncident(email, {
        title: "Database outage",
        description: "Primary database is unavailable.",
        severity: "Critical",
        status: "Open",
      });
      await makeIncident(email, {
        title: "Routine service alert",
        description: "A non-urgent service notice.",
        severity: "Low",
        status: "Resolved",
      });
      renderApp("/incidents");

      expect(await screen.findByRole("link", { name: /Database outage/ })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Routine service alert/ })).toBeInTheDocument();

      const actor = userEvent.setup();
      await actor.type(screen.getByRole("textbox", { name: "Search incidents" }), "database");
      await actor.selectOptions(screen.getByRole("combobox", { name: "All statuses" }), "Open");
      await actor.selectOptions(screen.getByRole("combobox", { name: "All severities" }), "Critical");
      await actor.click(screen.getByRole("button", { name: "Apply" }));

      expect(await screen.findByRole("link", { name: /Database outage/ })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /Routine service alert/ })).not.toBeInTheDocument();
      expect(await Incident.countDocuments({ reportedBy: await User.findOne({ email }).then((user) => user._id) })).toBe(2);
    });

    it("paginates through the backend page metadata", async () => {
      const email = incidentTestUser.email;
      await User.updateOne({ _id: incidentTestUser._id }, { role: "Manager" });
      const reporter = await User.findOne({ email });
      await Incident.create(Array.from({ length: 21 }, (_, index) => {
        incidentSeed += 1;
        return {
          reference: `INC-CLIENT-PAGE-${Date.now()}-${incidentSeed}`,
          title: `Paged incident ${index + 1}`,
          description: "Pagination integration record.",
          severity: "Low",
          priority: "Low",
          status: "Open",
          category: "Integration",
          reportedBy: reporter._id,
        };
      }));
      renderApp("/incidents");

      expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
      expect(screen.getAllByRole("link").filter((link) => /Paged incident/.test(link.textContent))).toHaveLength(20);
      await userEvent.setup().click(screen.getByRole("button", { name: "Next" }));
      expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
      expect(screen.getAllByRole("link").filter((link) => /Paged incident/.test(link.textContent))).toHaveLength(1);
    });

    it("creates an incident using the backend and reports success", async () => {
      const email = incidentTestUser.email;
      const actor = userEvent.setup();
      renderApp("/incidents");
      await actor.click(await screen.findByRole("button", { name: "Report incident" }));
      await actor.type(screen.getByLabelText("Title"), "New client incident");
      await actor.type(screen.getByLabelText("Description"), "A newly reported integration incident.");
      await actor.type(screen.getByLabelText("Category"), "Platform");
      await actor.selectOptions(screen.getByLabelText("severity"), "High");
      await actor.selectOptions(screen.getByLabelText("priority"), "Critical");
      await actor.click(screen.getByRole("button", { name: "Create incident" }));

      expect(await screen.findByRole("status")).toHaveTextContent("Incident created successfully");
      expect(await screen.findByRole("link", { name: /New client incident/ })).toBeInTheDocument();
      const created = await Incident.findOne({ title: "New client incident" });
      expect(created).toMatchObject({
        severity: "High",
        priority: "Critical",
        category: "Platform",
        status: "Open",
      });
      expect(created.reportedBy.toString()).toBe((await User.findOne({ email }))._id.toString());
    });

    it("rejects unauthenticated incident access and disallows Developer assignment", async () => {
      const email = incidentTestUser.email;
      const incident = await makeIncident(email);
      await expect(
        (await import("../api/incidents.js")).assignIncident(incident.reference, incidentTestUser._id.toString()),
      ).rejects.toMatchObject({ response: { status: 403 } });

      window.sessionStorage.clear();
      await expect(fetchIncidents()).rejects.toMatchObject({ response: { status: 401 } });
    });

    it("hides assignment controls from Developers and denies incidents they cannot access", async () => {
      const visibleIncident = await makeIncident(incidentTestUser.email);
      renderApp(`/incidents/${visibleIncident.reference}`);
      expect(await screen.findByRole("heading", { name: "Incident details" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Assignment" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Assign incident" })).not.toBeInTheDocument();

      cleanup();
      const otherDeveloper = await User.create({
        name: "Other Developer",
        email: "other-incident-developer@example.com",
        passwordHash: "integration-test-hash",
        role: "Developer",
      });
      const privateIncident = await makeIncident(otherDeveloper.email);
      renderApp(`/incidents/${privateIncident.reference}`);
      expect(await screen.findByRole("heading", { name: "Incident unavailable" })).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("Incident not found");
    });

    it("assigns incidents, follows valid transitions, records resolution and comments, and rejects invalid transitions", async () => {
      const managerEmail = incidentTestUser.email;
      await User.updateOne({ _id: incidentTestUser._id }, { role: "Manager" });
      const assignee = await User.create({
        name: "Workflow Developer",
        email: "workflow-developer@example.com",
        passwordHash: "integration-test-hash",
        role: "Developer",
      });
      const incident = await makeIncident(managerEmail);
      renderApp(`/incidents/${incident.reference}`);
      const actor = userEvent.setup();

      expect(await screen.findByRole("heading", { name: "Assignment" })).toBeInTheDocument();
      expect(await screen.findByRole("option", { name: /Workflow Developer/ })).toBeInTheDocument();
      await actor.selectOptions(screen.getByLabelText("Assign to Developer"), assignee._id.toString());
      await actor.click(screen.getByRole("button", { name: "Assign incident" }));
      expect(await screen.findByRole("button", { name: "Move to In Progress" })).toBeInTheDocument();

      const { updateIncidentStatus } = await import("../api/incidents.js");
      await expect(updateIncidentStatus(incident.reference, { status: "Closed" }))
        .rejects.toMatchObject({ response: { status: 409 } });
      await actor.click(screen.getByRole("button", { name: "Move to In Progress" }));
      expect(await screen.findByRole("button", { name: "Move to Resolved" })).toBeInTheDocument();
      await expect(updateIncidentStatus(incident.reference, { status: "Resolved" }))
        .rejects.toMatchObject({ response: { status: 400 } });
      await actor.type(screen.getByLabelText("Resolution details"), "Service restored and monitored.");
      await actor.click(screen.getByRole("button", { name: "Move to Resolved" }));
      expect(await screen.findByText("Service restored and monitored.")).toBeInTheDocument();

      expect(await screen.findByRole("button", { name: "Move to Closed" })).toBeInTheDocument();
      expect(await updateIncidentStatus(incident.reference, { status: "Closed" })).toMatchObject({ status: "Closed" });
      await expect(updateIncidentStatus(incident.reference, { status: "Assigned" }))
        .rejects.toMatchObject({ response: { status: 409 } });
    });

    it("creates and displays an incident comment", async () => {
      const incident = await makeIncident(incidentTestUser.email);
      renderApp(`/incidents/${incident.reference}`);
      const actor = userEvent.setup();
      await screen.findByRole("heading", { name: "Comments" });
      await actor.type(screen.getByLabelText("Add a comment"), "Monitoring remains stable.");
      await waitFor(() => expect(screen.getByRole("button", { name: "Add comment" })).toBeEnabled());
      await actor.click(screen.getByRole("button", { name: "Add comment" }));

      expect(await screen.findByText("Monitoring remains stable.")).toBeInTheDocument();
      expect(await screen.findByText("Incident Integration User")).toBeInTheDocument();
      expect((await fetchIncidentComments(incident.reference)).map((comment) => comment.body))
        .toContain("Monitoring remains stable.");
    });

    it("preserves resolution details when the resolve request fails", async () => {
      await User.updateOne({ _id: incidentTestUser._id }, { role: "Manager" });
      const incident = await makeIncident(incidentTestUser.email, { status: "In Progress" });
      renderApp(`/incidents/${incident.reference}`);
      const actor = userEvent.setup();
      const resolution = "Restarted primary and verified writes.";
      await actor.type(await screen.findByLabelText("Resolution details"), resolution);

      const originalUpdateStatus = IncidentService.updateIncidentStatus;
      IncidentService.updateIncidentStatus = async () => { throw new Error("Test-only status update failure"); };
      try {
        await actor.click(screen.getByRole("button", { name: "Move to Resolved" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error");
        expect(screen.getByLabelText("Resolution details")).toHaveValue(resolution);
      } finally {
        IncidentService.updateIncidentStatus = originalUpdateStatus;
      }

      await actor.click(screen.getByRole("button", { name: "Move to Resolved" }));
      expect(await screen.findByText(resolution)).toBeInTheDocument();
    });

    it("shows empty and retryable API failure states", async () => {
      await User.updateOne({ _id: incidentTestUser._id }, { role: "Manager" });
      renderApp("/incidents");
      expect(await screen.findByRole("heading", { name: "No incidents found" })).toBeInTheDocument();

      cleanup();
      const originalListIncidents = IncidentService.listIncidents;
      IncidentService.listIncidents = async () => { throw new Error("Test-only incident service failure"); };
      try {
        renderApp("/incidents");
        expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error");
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
      } finally {
        IncidentService.listIncidents = originalListIncidents;
      }
    });
  });

  describe("change management against the Express API", () => {
    beforeEach(async () => {
      changeTestUser = await User.create({
        name: "Change Requester",
        email: "change-integration@example.com",
        passwordHash: "integration-test-hash",
        role: "Developer",
      });
      setAuthUser(changeTestUser);
    });

    it("creates a complete change request through the submission form", async () => {
      renderApp("/changes");
      const actor = userEvent.setup();
      await actor.click(await screen.findByRole("button", { name: "Submit change" }));
      await actor.type(screen.getByLabelText("Title"), "Rotate platform certificate");
      await actor.type(screen.getByLabelText("Description"), "Replace the certificate during the maintenance window.");
      await actor.type(screen.getByLabelText("Reason for change"), "The current certificate expires soon.");
      await actor.type(screen.getByLabelText("Risk assessment"), "Authentication may briefly be unavailable.");
      await actor.type(screen.getByLabelText("Implementation plan"), "Install the replacement and verify login.");
      await actor.type(screen.getByLabelText("Rollback plan"), "Restore the previous certificate if validation fails.");
      await actor.type(screen.getByLabelText("Planned implementation date"), "2027-01-15T10:00");
      await actor.click(screen.getByRole("button", { name: "Submit change request" }));

      expect(await screen.findByRole("status")).toHaveTextContent("Change request submitted successfully");
      expect(await screen.findByRole("link", { name: /Rotate platform certificate/ })).toBeInTheDocument();
      const created = await ChangeRequest.findOne({ title: "Rotate platform certificate" });
      expect(created).toMatchObject({
        requestedBy: changeTestUser._id,
        status: "Submitted",
        riskAssessment: "Authentication may briefly be unavailable.",
        implementationPlan: "Install the replacement and verify login.",
        rollbackPlan: "Restore the previous certificate if validation fails.",
      });
      expect(created.plannedImplementationDate.toISOString())
        .toBe(new Date("2027-01-15T10:00").toISOString());
    }, 15000);

    it("lists, filters by backend status, paginates, and opens request details", async () => {
      const manager = await User.create({
        name: "Change Manager",
        email: "change-manager@example.com",
        passwordHash: "integration-test-hash",
        role: "Manager",
      });
      setAuthUser(manager);
      await ChangeRequest.create(Array.from({ length: 21 }, (_, index) => {
        incidentSeed += 1;
        return {
          reference: `CHG-CLIENT-LIST-${Date.now()}-${incidentSeed}`,
          title: `Change request ${index + 1}`,
          description: "A paginated change request record.",
          reason: "Verify filtering and pagination in the list.",
          riskAssessment: "No production operation is performed in this test.",
          implementationPlan: "Store a database test fixture.",
          rollbackPlan: "The test fixture is deleted before the next test.",
          plannedImplementationDate: new Date("2027-01-15T10:00:00.000Z"),
          requestedBy: changeTestUser._id,
          status: index === 0 ? "Approved" : "Submitted",
        };
      }));
      renderApp("/changes");

      expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
      expect(screen.getAllByRole("link").filter((link) => /Change request \d+/.test(link.textContent))).toHaveLength(20);
      const actor = userEvent.setup();
      await actor.selectOptions(screen.getByLabelText("Filter by status"), "Approved");
      expect(await screen.findByText("1 total")).toBeInTheDocument();
      const detailLink = screen.getByRole("link", { name: /Change request 1/ });
      await actor.click(detailLink);
      expect(await screen.findByRole("heading", { name: "Request details" })).toBeInTheDocument();
      expect(screen.getByText("Verify filtering and pagination in the list.")).toBeInTheDocument();
      expect(screen.getByText("No review history yet.")).toBeInTheDocument();
    });

    it("allows an authorized non-requester to review and approve after starting review", async () => {
      const reviewer = await User.create({
        name: "Independent Manager",
        email: "independent-reviewer@example.com",
        passwordHash: "integration-test-hash",
        role: "Manager",
      });
      const change = await makeChange(changeTestUser._id);
      setAuthUser(reviewer);
      renderApp(`/changes/${change.reference}`);
      const actor = userEvent.setup();

      expect(await screen.findByText("Risk assessment")).toBeInTheDocument();
      expect(screen.getByText("A short service interruption may occur.")).toBeInTheDocument();
      expect(screen.getByText("Apply the change and validate service health.")).toBeInTheDocument();
      expect(screen.getByText("Restore the prior configuration if checks fail.")).toBeInTheDocument();
      expect(screen.getByText(/2027/)).toBeInTheDocument();

      await actor.click(screen.getByRole("button", { name: "Start review" }));
      expect(await screen.findByRole("button", { name: "Approve request" })).toBeInTheDocument();
      await actor.click(screen.getByRole("button", { name: "Approve request" }));
      expect(await screen.findByRole("status")).toHaveTextContent("Change request approved");

      const saved = await ChangeRequest.findById(change._id);
      expect(saved.status).toBe("Approved");
      const history = await fetchChangeHistory(change.reference);
      expect(history).toHaveLength(2);
      expect(history[0]).toMatchObject({ status: "Under Review", reviewer: reviewer._id.toString() });
      expect(history[1]).toMatchObject({ status: "Approved", reviewer: reviewer._id.toString() });
      expect(await fetchChanges({ status: "Approved" })).toMatchObject({ pagination: { total: 1 } });
    });

    it("hides reviewer actions from Developers and blocks unauthorized and self-approval", async () => {
      const ownRequest = await makeChange(changeTestUser._id);
      renderApp(`/changes/${ownRequest.reference}`);
      expect(await screen.findByRole("heading", { name: "Request details" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Start review" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Approve request" })).not.toBeInTheDocument();
      await expect(reviewChange(ownRequest.reference, { status: "Under Review" }))
        .rejects.toMatchObject({ response: { status: 403 } });

      await User.updateOne({ _id: changeTestUser._id }, { role: "Manager" });
      cleanup();
      setAuthUser(changeTestUser);
      renderApp(`/changes/${ownRequest.reference}`);
      expect(await screen.findByText(/cannot review or approve your own change/)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Start review" })).not.toBeInTheDocument();
      await expect(reviewChange(ownRequest.reference, { status: "Under Review" }))
        .rejects.toMatchObject({ response: { status: 403 } });
    });

    it("requires a rejection reason and records rejection history", async () => {
      const reviewer = await User.create({
        name: "Rejection Manager",
        email: "rejection-reviewer@example.com",
        passwordHash: "integration-test-hash",
        role: "Manager",
      });
      const change = await makeChange(changeTestUser._id, { status: "Under Review" });
      setAuthUser(reviewer);
      renderApp(`/changes/${change.reference}`);
      const actor = userEvent.setup();
      expect(await screen.findByRole("button", { name: "Reject request" })).toBeDisabled();
      await expect(reviewChange(change.reference, { status: "Rejected" }))
        .rejects.toMatchObject({ response: { status: 400 } });
      await actor.type(screen.getByLabelText("Rejection reason (required to reject)"), "Risk controls need more detail.");
      await actor.click(screen.getByRole("button", { name: "Reject request" }));

      expect(await screen.findByRole("status")).toHaveTextContent("Change request rejected");
      expect(screen.getAllByText("Risk controls need more detail.")).toHaveLength(2);
      const history = await fetchChangeHistory(change.reference);
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({
        status: "Rejected",
        comments: "Risk controls need more detail.",
        reviewer: reviewer._id.toString(),
      });
    });

    it("shows a retryable list error and recovers on retry", async () => {
      renderApp("/changes");
      expect(await screen.findByRole("heading", { name: "No change requests found" })).toBeInTheDocument();
      cleanup();
      const change = await makeChange(changeTestUser._id);
      const originalListChanges = ChangeService.listChanges;
      let shouldFail = true;
      ChangeService.listChanges = async (...args) => {
        if (shouldFail) {
          shouldFail = false;
          throw new Error("Test-only change service failure");
        }
        return originalListChanges(...args);
      };
      try {
        renderApp("/changes");
        expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error");
        await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
        expect(await screen.findByRole("link", { name: /Integration change request/ })).toBeInTheDocument();
      } finally {
        ChangeService.listChanges = originalListChanges;
      }
      expect((await createChange({
        title: "Second submitted change",
        description: "Test direct change creation wrapper.",
        reason: "Verify the client API wrapper.",
        riskAssessment: "No operational change is initiated.",
        implementationPlan: "Create a database record.",
        rollbackPlan: "Delete the test database record.",
        plannedImplementationDate: "2027-01-15T10:00:00.000Z",
      })).status).toBe("Submitted");
    });
  });

  describe("dashboard integration with the authorized backend API", () => {
    it.each(["Admin", "Manager"])("%s loads actual backend summary statistics", async (role) => {
      const email = `${role.toLowerCase()}-dashboard@example.com`;
      await registerAndSignIn({ name: `${role} Dashboard User` }, email);
      await User.updateOne({ email }, { role });
      await seedDashboardRecords(email);
      cleanup();
      renderApp("/");

      expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
      expect(await screen.findByText("Total incidents")).toBeInTheDocument();
      expect(screen.getByText("2", { selector: "p.text-3xl" })).toBeInTheDocument();
      expect(screen.getByText("Critical severity")).toBeInTheDocument();
      expect(screen.getByText("Incidents by severity")).toBeInTheDocument();
      expect(screen.getByText("Incidents by status")).toBeInTheDocument();
      expect(screen.getByText("Change requests by status")).toBeInTheDocument();
      expect(screen.getByText("Pending changes")).toBeInTheDocument();
    });

    it("denies Developers at the dashboard endpoint and shows the restricted view", async () => {
      const email = "developer-dashboard@example.com";
      await registerAndSignIn({ name: "Developer Dashboard User" }, email);
      await expect(fetchDashboardSummary()).rejects.toMatchObject({
        response: { status: 403 },
      });
      expect(screen.getByRole("heading", { name: "Dashboard access restricted" })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Overview" })).not.toBeInTheDocument();
    });

    it("renders explicit empty states for the backend's zero-count response", async () => {
      const email = "admin-empty-dashboard@example.com";
      await registerAndSignIn({ name: "Empty Dashboard Admin" }, email);
      await setCurrentUserRole("Admin", email);

      expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
      expect(screen.getByText("Total incidents").parentElement.querySelector("p.text-3xl")).toHaveTextContent("0");
      const changeRequestLabel = screen.getAllByText("Change requests").find((element) => element.tagName === "P");
      expect(changeRequestLabel.parentElement.querySelector("p.text-3xl")).toHaveTextContent("0");
      expect(screen.getAllByText("Nothing to chart yet")).toHaveLength(3);
    });

    it("shows a retryable error when the dashboard API cannot be reached", async () => {
      const email = "manager-error-dashboard@example.com";
      await registerAndSignIn({ name: "Error Dashboard Manager" }, email);
      await User.updateOne({ email }, { role: "Manager" });
      cleanup();
      const originalGetSummary = DashboardService.getSummary;
      DashboardService.getSummary = async () => {
        throw new Error("Test-only dashboard service failure");
      };
      try {
        renderApp("/");
        expect(await screen.findByRole("heading", { name: "Dashboard unavailable" })).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("Internal server error");
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
      } finally {
        DashboardService.getSummary = originalGetSummary;
      }
    }, 15000);
  });

  it("shows backend login errors and does not create an authenticated session", async () => {
    const actor = userEvent.setup();
    renderApp("/login");
    await actor.type(screen.getByLabelText("Email address"), "nobody@example.com");
    await actor.type(screen.getByLabelText("Password"), "wrong password");
    await actor.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(window.sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("clears an invalid stored token and redirects to sign in", async () => {
    window.sessionStorage.setItem(TOKEN_KEY, "invalid.jwt.token");
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Sign in to OpsDesk" })).toBeInTheDocument();
    expect(await screen.findByText("Your session has expired. Please sign in again.")).toBeInTheDocument();
    expect(window.sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it.each([
    ["Developer", ["Incidents", "Change requests"], ["Users", "Audit logs"]],
    ["Manager", ["Overview", "Incidents", "Change requests", "Users"], ["Audit logs"]],
    ["Admin", ["Overview", "Incidents", "Change requests", "Users", "Audit logs"], []],
  ])("shows navigation appropriate for the %s role", async (role, shown, hidden) => {
    const email = `${role.toLowerCase()}@example.com`;
    await registerAndSignIn({ name: `${role} User` }, email);
    await User.updateOne({ email }, { role });
    cleanup();
    renderApp("/");

    for (const label of shown) await waitFor(() => expect(screen.getByText(label)).toBeInTheDocument());
    for (const label of hidden) expect(screen.queryByText(label)).not.toBeInTheDocument();
  });

  describe("user management integration with the authorized backend API", () => {
    it("shows loading state, lists paginated users, and filters current page by search and role", async () => {
      const admin = await User.create({
        name: "Directory Admin",
        email: "directory-admin@example.com",
        passwordHash: "integration-test-hash",
        role: "Admin",
      });
      await User.create(Array.from({ length: 21 }, (_, index) => ({
        name: index === 0 ? "Alpha Manager" : `Directory Member ${index + 1}`,
        email: `member-${index + 1}@example.com`,
        passwordHash: "integration-test-hash",
        role: index === 0 ? "Manager" : "Developer",
      })));
      setAuthUser(admin);

      const originalListUsers = UserService.listUsers;
      let releaseUsers;
      UserService.listUsers = (...args) => new Promise((resolve, reject) => {
        releaseUsers = () => originalListUsers(...args).then(resolve, reject);
      });
      try {
        renderApp("/users");
        expect(await screen.findByLabelText("Loading users")).toBeInTheDocument();
        await waitFor(() => expect(releaseUsers).toEqual(expect.any(Function)));
        releaseUsers();
      } finally {
        UserService.listUsers = originalListUsers;
      }
      expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
      expect(screen.getByText("22 total")).toBeInTheDocument();

      const actor = userEvent.setup();
      await actor.selectOptions(screen.getByLabelText("Filter by role"), "Manager");
      expect(screen.getByRole("link", { name: /Alpha Manager/ })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /Directory Admin/ })).not.toBeInTheDocument();

      await actor.selectOptions(screen.getByLabelText("Filter by role"), "");
      await actor.type(screen.getByLabelText("Search users"), "nonexistent-user-query");
      expect(screen.getByRole("heading", { name: "No matching users on this page" })).toBeInTheDocument();
      await actor.click(screen.getByRole("button", { name: "Clear filters" }));
      expect(screen.getByRole("link", { name: /Alpha Manager/ })).toBeInTheDocument();

      await actor.click(screen.getByRole("button", { name: "Next" }));
      expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Directory Admin/ })).toBeInTheDocument();
    });

    it("supports Admin role updates, prevents self-role changes, and updates own profile", async () => {
      const admin = await User.create({
        name: "Role Admin",
        email: "role-admin@example.com",
        passwordHash: "integration-test-hash",
        role: "Admin",
      });
      const target = await User.create({
        name: "Target Developer",
        email: "target-dev@example.com",
        passwordHash: "integration-test-hash",
        role: "Developer",
      });
      setAuthUser(admin);

      renderApp("/users");
      const actor = userEvent.setup();
      const targetLink = await screen.findByRole("link", { name: /Target Developer/ });
      await actor.click(targetLink);

      expect(await screen.findByRole("heading", { name: "Target Developer" })).toBeInTheDocument();
      await actor.selectOptions(screen.getByLabelText("Assigned role"), "Manager");
      await actor.click(screen.getByRole("button", { name: "Update role" }));
      expect(await screen.findByRole("status")).toHaveTextContent("Role updated to Manager.");

      const savedTarget = await User.findById(target._id);
      expect(savedTarget.role).toBe("Manager");

      cleanup();
      renderApp(`/users/${admin._id}`);
      expect(await screen.findByText("Administrators cannot change their own role.")).toBeInTheDocument();

      const nameInput = screen.getByLabelText("Full name");
      await actor.clear(nameInput);
      await actor.type(nameInput, "Updated Role Admin");
      await actor.click(screen.getByRole("button", { name: "Save profile" }));
      expect(await screen.findByRole("status")).toHaveTextContent("Profile updated.");
      expect(await fetchUser(admin._id.toString())).toMatchObject({ name: "Updated Role Admin" });
    });

    it("denies Developers at the user directory API and recovers from directory API failures", async () => {
      const developer = await User.create({
        name: "Restricted Developer",
        email: "restricted-dev@example.com",
        passwordHash: "integration-test-hash",
        role: "Developer",
      });
      setAuthUser(developer);

      renderApp("/users");
      expect(await screen.findByRole("heading", { name: "User directory restricted" })).toBeInTheDocument();
      await expect(fetchUsers()).rejects.toMatchObject({ response: { status: 403 } });
      await expect(changeUserRole(developer._id.toString(), "Admin")).rejects.toMatchObject({
        response: { status: 403 },
      });
      expect((await updateUserProfile(developer._id.toString(), { name: "Self Updated Dev" })).name).toBe("Self Updated Dev");

      const manager = await User.create({
        name: "Retry Manager",
        email: "retry-manager@example.com",
        passwordHash: "integration-test-hash",
        role: "Manager",
      });
      cleanup();
      setAuthUser(manager);

      const originalListUsers = UserService.listUsers;
      let shouldFail = true;
      UserService.listUsers = async (...args) => {
        if (shouldFail) {
          shouldFail = false;
          throw new Error("Test-only user directory failure");
        }
        return originalListUsers(...args);
      };
      try {
        renderApp("/users");
        expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error");
        await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
        expect(await screen.findByRole("link", { name: /Retry Manager/ })).toBeInTheDocument();
      } finally {
        UserService.listUsers = originalListUsers;
      }
    });
  });

  describe("audit log integration with the authorized backend API", () => {
    it("shows loading state, lists paginated audit logs, and displays read-only metadata details", async () => {
      const admin = await User.create({
        name: "Audit Admin",
        email: "audit-admin@example.com",
        passwordHash: "integration-test-hash",
        role: "Admin",
      });
      await AuditLog.create(Array.from({ length: 21 }, (_, index) => ({
        actor: admin._id,
        action: index === 0 ? "USER_ROLE_CHANGED" : "INCIDENT_CREATED",
        entityType: index === 0 ? "User" : "Incident",
        entityId: admin._id,
        details: { sequence: index + 1, note: `Audit metadata ${index + 1}` },
      })));
      setAuthUser(admin);

      const originalListAuditLogs = AuditQueryService.listAuditLogs;
      let releaseAuditLogs;
      AuditQueryService.listAuditLogs = (...args) => new Promise((resolve, reject) => {
        releaseAuditLogs = () => originalListAuditLogs(...args).then(resolve, reject);
      });
      try {
        renderApp("/audit-logs");
        expect(await screen.findByLabelText("Loading audit logs")).toBeInTheDocument();
        await waitFor(() => expect(releaseAuditLogs).toEqual(expect.any(Function)));
        releaseAuditLogs();
      } finally {
        AuditQueryService.listAuditLogs = originalListAuditLogs;
      }
      expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
      expect(screen.getByText("21 total")).toBeInTheDocument();

      const actor = userEvent.setup();
      const viewButtons = screen.getAllByRole("button", { name: "View details" });
      await actor.click(viewButtons[0]);
      expect(screen.getByText("Metadata")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();

      await actor.click(screen.getByRole("button", { name: "Next" }));
      expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    });

    it("filters audit logs by action, entity type, and renders empty state when no logs match", async () => {
      const admin = await User.create({
        name: "Filter Admin",
        email: "filter-admin@example.com",
        passwordHash: "integration-test-hash",
        role: "Admin",
      });
      await AuditLog.create([
        {
          actor: admin._id,
          action: "INCIDENT_CREATED",
          entityType: "Incident",
          details: { reference: "INC-AUDIT-1" },
        },
        {
          actor: admin._id,
          action: "CHANGE_APPROVED",
          entityType: "ChangeRequest",
          details: { status: "Approved" },
        },
      ]);
      setAuthUser(admin);

      renderApp("/audit-logs");
      expect(await screen.findByText("2 total")).toBeInTheDocument();

      const actor = userEvent.setup();
      await actor.selectOptions(screen.getByLabelText("Filter by action"), "CHANGE_APPROVED");
      expect(await screen.findByText("1 total")).toBeInTheDocument();
      const resultsRegion = screen.getByRole("region", { name: "Audit log results" });
      expect(within(resultsRegion).getByText("ChangeRequest")).toBeInTheDocument();

      await actor.selectOptions(screen.getByLabelText("Filter by entity type"), "User");
      expect(await screen.findByRole("heading", { name: "No audit logs found" })).toBeInTheDocument();
    });

    it("restricts audit logs to Admin, handles API errors, and supports retry", async () => {
      const manager = await User.create({
        name: "Audit Manager",
        email: "audit-manager@example.com",
        passwordHash: "integration-test-hash",
        role: "Manager",
      });
      setAuthUser(manager);

      renderApp("/audit-logs");
      expect(await screen.findByRole("heading", { name: "Audit logs restricted" })).toBeInTheDocument();
      await expect(fetchAuditLogs()).rejects.toMatchObject({ response: { status: 403 } });

      const admin = await User.create({
        name: "Audit Retry Admin",
        email: "audit-retry-admin@example.com",
        passwordHash: "integration-test-hash",
        role: "Admin",
      });
      await AuditLog.create({
        actor: admin._id,
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: admin._id,
        details: { role: "Admin" },
      });
      cleanup();
      setAuthUser(admin);

      const originalListAuditLogs = AuditQueryService.listAuditLogs;
      let shouldFail = true;
      AuditQueryService.listAuditLogs = async (...args) => {
        if (shouldFail) {
          shouldFail = false;
          throw new Error("Test-only audit log failure");
        }
        return originalListAuditLogs(...args);
      };
      try {
        renderApp("/audit-logs");
        expect(await screen.findByRole("alert")).toHaveTextContent("Internal server error");
        await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
        expect(await screen.findByText("1 total")).toBeInTheDocument();
        const resultsRegion = screen.getByRole("region", { name: "Audit log results" });
        expect(within(resultsRegion).getByText("USER_REGISTERED")).toBeInTheDocument();
      } finally {
        AuditQueryService.listAuditLogs = originalListAuditLogs;
      }
    });
  });
});
