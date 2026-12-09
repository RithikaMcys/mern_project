import { describe, expect, test } from "@jest/globals";
import request from "supertest";

import app from "../app.js";

describe("public API endpoints", () => {
  test("GET / returns the backend welcome response", async () => {
    const response = await request(app)
      .get("/")
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "Welcome to PulseWorks AI Backend"
    });
  });

  test("GET /api/health returns the API health response", async () => {
    const response = await request(app)
      .get("/api/health")
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "API is healthy"
    });
  });
});
