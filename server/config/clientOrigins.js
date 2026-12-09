const localOrigins = [
  "http://localhost:5173",
  "http://localhost:5174"
];

export function getClientOrigins() {
  return [...new Set([
    ...localOrigins,
    ...(process.env.CLIENT_ORIGINS || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  ])];
}
