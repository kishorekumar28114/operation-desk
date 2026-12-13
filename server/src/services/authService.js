const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const env = require("../config/env");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { recordAudit } = require("./auditService");

const SALT_ROUNDS = 12;

async function register({ name, email, password }) {
  const session = await mongoose.startSession();
  let createdUser;

  try {
    await session.withTransaction(async () => {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      [createdUser] = await User.create(
        [{ name, email, passwordHash, role: "Developer" }],
        { session },
      );
      await recordAudit({
        actor: createdUser._id,
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: createdUser._id,
        details: { role: createdUser.role },
        session,
      });
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("An account with this email already exists", 409, "EMAIL_IN_USE");
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return createdUser;
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const token = jwt.sign(
    { sub: user.id },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn },
  );
  return { token, user };
}

module.exports = { login, register };
