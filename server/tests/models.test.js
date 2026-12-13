const mongoose = require("mongoose");
const AuditLog = require("../src/models/AuditLog");
const User = require("../src/models/User");
const { connectTestDatabase, disconnectTestDatabase } = require("./helpers/mongo");

beforeAll(async () => {
  await connectTestDatabase();
}, 120000);

afterAll(async () => {
  await disconnectTestDatabase();
}, 120000);

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
});

describe("User model", () => {
  test("normalizes email and never serializes password hashes", async () => {
    const user = await User.create({
      name: "Test Developer",
      email: "  PERSON@EXAMPLE.COM ",
      passwordHash: "hash-value",
    });

    expect(user.email).toBe("person@example.com");
    expect(user.role).toBe("Developer");
    expect(user.toJSON()).not.toHaveProperty("passwordHash");
    const retrievedUser = await User.findById(user.id);
    expect(retrievedUser.passwordHash).toBeUndefined();

    const explicitlySelectedUser = await User.findById(user.id).select("+passwordHash");
    expect(explicitlySelectedUser.passwordHash).toBe("hash-value");
    expect(explicitlySelectedUser.toJSON()).not.toHaveProperty("passwordHash");
  });

  test("enforces unique email addresses", async () => {
    await User.create({ name: "One Person", email: "same@example.com", passwordHash: "hash" });

    await expect(
      User.create({ name: "Two Person", email: "same@example.com", passwordHash: "other-hash" }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});

describe("AuditLog model", () => {
  test("stores append-only records with timestamps", async () => {
    const record = await AuditLog.create({
      action: "USER_REGISTERED",
      entityType: "User",
      details: { role: "Developer" },
    });

    expect(record.createdAt).toBeInstanceOf(Date);
    await expect(AuditLog.updateOne({ _id: record.id }, { action: "CHANGED" })).rejects.toThrow(
      "Audit log records are immutable",
    );
    await expect(AuditLog.deleteOne({ _id: record.id })).rejects.toThrow(
      "Audit log records are immutable",
    );
    await expect(AuditLog.findById(record.id)).resolves.toHaveProperty("action", "USER_REGISTERED");
  });
});
