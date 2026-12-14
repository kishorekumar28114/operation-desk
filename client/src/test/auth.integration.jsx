import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { createRequire } from "node:module";
import App from "../App.jsx";
import { apiClient } from "../api/client.js";
import { TOKEN_KEY } from "../api/client.js";

const require = createRequire(import.meta.url);
let app;
let server;
let User;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_client_test";
  process.env.JWT_ACCESS_SECRET = "client-integration-test-secret-at-least-32-characters";
  process.env.JWT_ACCESS_EXPIRES_IN = "1h";
  process.env.CLIENT_URL = "http://localhost:5173";

  const createApp = require("../../../server/src/app.js");
  const mongoose = require("mongoose");
  const { connectTestDatabase } = require("../../../server/tests/helpers/mongo.js");
  User = require("../../../server/src/models/User.js");
  await connectTestDatabase();
  await Promise.all([User.init()]);

  app = createApp();
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  apiClient.defaults.baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
  globalThis.testMongoose = mongoose;
}, 120000);

beforeEach(async () => {
  await Promise.all(
    Object.values(globalThis.testMongoose.connection.collections)
      .map((collection) => collection.deleteMany({})),
  );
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
  renderApp("/register");
  await actor.type(screen.getByLabelText("Full name"), user.name);
  await actor.type(screen.getByLabelText("Email address"), email);
  await actor.type(screen.getByLabelText("Password"), "valid integration password");
  await actor.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Account created");
  await actor.type(screen.getByLabelText("Email address"), email);
  await actor.type(screen.getByLabelText("Password"), "valid integration password");
  await actor.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("heading", { name: "Welcome to OpsDesk" })).toBeInTheDocument();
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
    expect(await screen.findByRole("heading", { name: "Welcome to OpsDesk" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(TOKEN_KEY)).toBe(token);

    await actor.click(screen.getAllByRole("button", { name: "Sign out" })[0]);
    expect(await screen.findByRole("heading", { name: "Sign in to OpsDesk" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(TOKEN_KEY)).toBeNull();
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
});
