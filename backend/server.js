
import { createServer } from "node:http";
import { initializeSecurity } from "./security/securityInit.js";
import connectDB from "./config/db.js";
import { attachSocketServer } from "./sockets/socketServer.js";
import { getClientOrigins } from "./config/clientOrigins.js";
import { logError, default as logger } from "./config/logger.js";
import app from "./app.js";

const httpServer = createServer(app);

attachSocketServer(httpServer, getClientOrigins());

// Server port
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Initialize security logging
    initializeSecurity();

    // Connect database
    await connectDB();

    // Start backend server
    httpServer.listen(PORT, () => {
      logger.info("PulseWorks AI backend started", {
        url: `http://localhost:${PORT}`,
        services: [
          "MongoDB",
          "Authentication",
          "Task API",
          "Project API",
          "Team API",
          "AI Insights API",
          "Notifications API",
          "Socket.IO",
          "Security Initialization",
          "Security Logging"
        ]
      });
    });

  } catch (error) {
    logError("Server startup failed", error);
    process.exit(1);
  }
};

startServer();
