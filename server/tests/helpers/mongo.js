const mongoose = require("mongoose");
const os = require("node:os");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

let replicaSet;

async function connectTestDatabase() {
  replicaSet = await MongoMemoryReplSet.create({
    binary: { downloadDir: "server/.cache/mongodb-binaries" },
    instanceOpts: [{ launchTimeout: 60000 }],
    replSet: { count: 1 },
  });
  await mongoose.connect(replicaSet.getUri("operation_desk_test"), {
    runtimeAdapters: { os },
  });
}

async function disconnectTestDatabase() {
  await mongoose.disconnect();
  if (replicaSet) {
    await replicaSet.stop();
    replicaSet = undefined;
  }
}

module.exports = { connectTestDatabase, disconnectTestDatabase };
