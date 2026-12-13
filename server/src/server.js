const createApp = require("./app");
const connectDatabase = require("./config/database");
const env = require("./config/env");

const app = createApp();

async function startServer() {
  await connectDatabase();

  return app.listen(env.port, () => {
    console.log(`Operation_Desk API listening on port ${env.port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start Operation_Desk API:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, startServer };
