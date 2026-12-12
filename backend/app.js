
import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/AuthRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import teamRoutes from "./routes/teamRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import { getClientOrigins } from "./config/clientOrigins.js";

import {
  logSecurity,
  logError
} from "./config/logger.js";

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: getClientOrigins(),
  credentials: true
}));

// Request parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// API rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,

  handler: (req, res) => {
    logSecurity("API rate limit exceeded", {
      ip: req.ip,
      path: req.originalUrl,
      method: req.method
    });

    res.status(429).json({
      success: false,
      message: "Too many requests. Please try again later."
    });
  }
});

app.use("/api", limiter);

// Home route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to PulseWorks AI Backend"
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "API is healthy"
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/activities", activityRoutes);

// Unknown route monitoring
app.use((req, res) => {
  logSecurity("Unknown API route requested", {
    ip: req.ip,
    path: req.originalUrl,
    method: req.method
  });

  res.status(404).json({
    success: false,
    message: "API route not found"
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  logError("API request failed", err);

  res.status(err.status >= 400 && err.status < 600 ? err.status : 500).json({
    success: false,
    message: err.status >= 400 && err.status < 500
      ? err.message
      : "Internal server error"
  });
});

export default app;
