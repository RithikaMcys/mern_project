
import winston from "winston";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const configDirectory = path.dirname(fileURLToPath(import.meta.url));
const logsDirectory = path.join(configDirectory, "..", "logs");

// Create logs folder automatically
fs.mkdirSync(logsDirectory, { recursive: true });

// Common log format
const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...metadata }) => {
    const details = Object.keys(metadata).length
      ? ` ${JSON.stringify(metadata)}`
      : "";

    return `${timestamp} [${level}]: ${message}${details}${stack ? `\n${stack}` : ""}`;
  })
);

// Main Winston logger
const logger = winston.createLogger({
  level: "info",
  format: logFormat,

  transports: [
    // Console output
    new winston.transports.Console(),

    // All application, authentication and security logs
    new winston.transports.File({
      filename: path.join(logsDirectory, "combined.log")
    }),

    // All error-level logs
    new winston.transports.File({
      filename: path.join(logsDirectory, "error.log"),
      level: "error"
    }),

    // Authentication logs only
    new winston.transports.File({
      filename: path.join(logsDirectory, "auth.log"),
      level: "info",
      format: winston.format.combine(
        winston.format((info) =>
          info.category === "auth" ? info : false
        )(),
        logFormat
      )
    })
  ]
});

// General error logging
export function logError(message, error) {
  logger.error(message, {
    error: error instanceof Error ? error.message : String(error),
    ...(error instanceof Error ? { stack: error.stack } : {})
  });
}

// Authentication logging
export function logAuth(message, details = {}) {
  logger.info(message, {
    ...details,
    category: "auth"
  });
}

export function logAuthError(message, error) {
  logger.error(message, {
    error: error instanceof Error ? error.message : String(error),
    ...(error instanceof Error ? { stack: error.stack } : {}),
    category: "auth"
  });
}

// Security event logging
export function logSecurity(message, details = {}) {
  logger.warn(message, {
    ...details,
    category: "security"
  });
}

export function logSecurityError(message, error) {
  logger.error(message, {
    error: error instanceof Error ? error.message : String(error),
    ...(error instanceof Error ? { stack: error.stack } : {}),
    category: "security"
  });
}

export default logger;
