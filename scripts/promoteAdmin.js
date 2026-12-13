#!/usr/bin/env node

const connectDatabase = require("../server/src/config/database");
const { promoteFirstAdmin } = require("../server/src/services/adminPromotionService");
const AppError = require("../server/src/utils/AppError");

async function main() {
  const email = process.argv[2];
  if (!email || process.argv.length !== 3) {
    console.error("Usage: node scripts/promoteAdmin.js <existing-account-email>");
    process.exitCode = 1;
    return;
  }

  try {
    await connectDatabase();
    const user = await promoteFirstAdmin(email);
    console.log(`Initial administrator role assigned to ${user.email}.`);
  } catch (error) {
    const message = error instanceof AppError
      ? error.message
      : "Admin promotion failed because of a database or unexpected error.";
    console.error(`Admin promotion failed: ${message}`);
    process.exitCode = 1;
  } finally {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
