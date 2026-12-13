process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";

jest.mock("../src/config/database", () => jest.fn());

const connectDatabase = require("../src/config/database");
const { app, startServer } = require("../src/server");

describe("server startup", () => {
  let listenSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    listenSpy = jest.spyOn(app, "listen").mockReturnValue({ close: jest.fn() });
  });

  afterEach(() => {
    listenSpy.mockRestore();
  });

  test("starts listening only after the database connects", async () => {
    const events = [];
    connectDatabase.mockImplementation(async () => {
      events.push("database");
    });
    listenSpy.mockImplementation(() => {
      events.push("listen");
    });

    await startServer();

    expect(events).toEqual(["database", "listen"]);
  });

  test("does not listen when the database connection fails", async () => {
    connectDatabase.mockRejectedValue(new Error("database unavailable"));

    await expect(startServer()).rejects.toThrow("database unavailable");
    expect(listenSpy).not.toHaveBeenCalled();
  });
});
