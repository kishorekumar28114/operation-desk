process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://localhost:27017/operation_desk_test";
process.env.JWT_ACCESS_SECRET = "test-only-secret-that-is-long-enough-to-satisfy-validation";

jest.mock("mongoose", () => ({
  connect: jest.fn(),
}));

const mongoose = require("mongoose");
const connectDatabase = require("../src/config/database");

describe("database connection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("connects with the configured MongoDB URI", async () => {
    const connection = { connection: { readyState: 1 } };
    mongoose.connect.mockResolvedValue(connection);

    await expect(connectDatabase()).resolves.toBe(connection);
    expect(mongoose.connect).toHaveBeenCalledWith(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
  });

  test("propagates connection failures", async () => {
    const error = new Error("database unavailable");
    mongoose.connect.mockRejectedValue(error);

    await expect(connectDatabase()).rejects.toBe(error);
  });
});
