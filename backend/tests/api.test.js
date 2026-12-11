import express from "express";
import request from "supertest";
import { jest, describe, it, expect } from "@jest/globals";
import { configureApp } from "../src/app.js";

const io = { engine: { clientsCount: 0 }, emit: jest.fn() };
const app = configureApp(express(), io);

describe("PulseWorks API security and health", () => {
  it("returns API health information", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.application).toBe("PulseWorks AI");
    expect(response.body.status).toBe("running");
  });
  it("protects task routes when no JWT is supplied", async () => {
    const response = await request(app).get("/api/tasks");
    expect(response.status).toBe(401);
    expect(response.body.message).toMatch(/authentication required/i);
  });
  it("protects the workspace users endpoint when no JWT is supplied", async () => {
    const response = await request(app).get("/api/users");
    expect(response.status).toBe(401);
    expect(response.body.message).toMatch(/authentication required/i);
  });
});
