import winston from "winston";

const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, stack, ...metadata }) => {
      const details = Object.keys(metadata).length
        ? ` ${JSON.stringify(metadata)}`
        : "";

      return `${timestamp} [${level}]: ${message}${details}${stack ? `\n${stack}` : ""}`;
    })
  ),
  transports: [new winston.transports.Console()]
});

export function logError(message, error) {
  const details = error instanceof Error
    ? { error: error.message, stack: error.stack }
    : { error: String(error) };

  logger.error(message, details);
}

export default logger;
