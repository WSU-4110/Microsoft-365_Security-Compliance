const express = require("express");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { createAuthRouter, requireAuth, requireRole } = require("../auth");
const { toCsv } = require("../csv");
const { findImpossibleTravel } = require("../geo");

const SECRET = process.env.JWT_SECRET || "dev-only-secret-change-me";

function makeRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("Test 1: requireAuth", () => {
  test("rejects missing or invalid tokens with 401 and allows valid Bearer token", () => {
    const resMissing = makeRes();
    const nextMissing = jest.fn();
    requireAuth({ headers: {} }, resMissing, nextMissing);
    expect(resMissing.status).toHaveBeenCalledWith(401);
    expect(nextMissing).not.toHaveBeenCalled();

    const validToken = jwt.sign({ userId: 1, email: "admin@test.com", role: "admin" }, SECRET);
    const reqValid = { headers: { authorization: `Bearer ${validToken}` } };
    const resValid = makeRes();
    const nextValid = jest.fn();
    requireAuth(reqValid, resValid, nextValid);
    expect(nextValid).toHaveBeenCalledTimes(1);
    expect(reqValid.user.role).toBe("admin");
  });
});

describe("Test 2: requireRole", () => {
  test("blocks unauthorized roles with 403 and permits allowed roles", () => {
    const middleware = requireRole("admin", "analyst");

    const resDenied = makeRes();
    const nextDenied = jest.fn();
    middleware({ user: { role: "viewer" } }, resDenied, nextDenied);
    expect(resDenied.status).toHaveBeenCalledWith(403);
    expect(nextDenied).not.toHaveBeenCalled();

    const resAllowed = makeRes();
    const nextAllowed = jest.fn();
    middleware({ user: { role: "admin" } }, resAllowed, nextAllowed);
    expect(nextAllowed).toHaveBeenCalledTimes(1);
  });
});

describe("Test 3: createAuthRouter POST /register", () => {
  test("rejects non-admin registration with 403 and allows admin to register a new user", async () => {
    const mockStore = {
      countUsers: jest.fn().mockResolvedValue(1),
      findUserByEmail: jest.fn().mockResolvedValue(null),
      createUser: jest.fn().mockResolvedValue({ id: 2 }),
    };

    const app = express();
    app.use(express.json());
    app.use("/auth", createAuthRouter(mockStore));

    const viewerToken = jwt.sign({ userId: 2, email: "viewer@test.com", role: "viewer" }, SECRET);
    const blocked = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${viewerToken}`)
      .send({ email: "new@test.com", password: "StrongPassword1!" });
    expect(blocked.status).toBe(403);

    const adminToken = jwt.sign({ userId: 1, email: "admin@test.com", role: "admin" }, SECRET);
    const allowed = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "analyst@test.com", password: "StrongPassword1!", role: "analyst" });
    expect(allowed.status).toBe(201);
    expect(allowed.body).toEqual({ success: true, role: "analyst" });
    expect(mockStore.createUser).toHaveBeenCalledTimes(1);
  });
});

describe("Test 4: createAuthRouter POST /login", () => {
  test("returns 401 on wrong password and returns a signed JWT on valid credentials", async () => {
    const passwordHash = await bcrypt.hash("StrongPassword1!", 10);
    const mockStore = {
      findUserByEmail: jest.fn().mockResolvedValue({
        id: 1,
        email: "admin@test.com",
        role: "admin",
        passwordHash,
      }),
    };

    const app = express();
    app.use(express.json());
    app.use("/auth", createAuthRouter(mockStore));

    const bad = await request(app)
      .post("/auth/login")
      .send({ email: "admin@test.com", password: "WrongPassword1!" });
    expect(bad.status).toBe(401);

    const good = await request(app)
      .post("/auth/login")
      .send({ email: "admin@test.com", password: "StrongPassword1!" });
    expect(good.status).toBe(200);
    expect(good.body.success).toBe(true);
    expect(typeof good.body.token).toBe("string");
    expect(good.body.role).toBe("admin");
  });
});

describe("Test 5: toCsv", () => {
  test("formats rows with UTF-8 BOM, quotes commas, and neutralizes formula injection", () => {
    const rows = [{ name: "Alice, Jr.", note: "=SUM(A1:A2)", tags: ["admin", "mfa"] }];
    const columns = [
      { label: "Name", value: "name" },
      { label: "Note", value: "note" },
      { label: "Tags", value: "tags" },
    ];

    const output = toCsv(rows, columns);
    expect(output.startsWith("\uFEFFName,Note,Tags\r\n")).toBe(true);
    expect(output).toContain('"Alice, Jr."');
    expect(output).toContain("'=SUM(A1:A2)");
    expect(output).toContain("admin; mfa");
  });
});

describe("Test 6: findImpossibleTravel", () => {
  test("flags sign-ins over 500 km apart exceeding 900 km/h and ignores normal travel", () => {
    const signIns = [
      {
        id: "s1",
        user: "u1",
        userName: "Alice",
        status: "success",
        city: "Detroit",
        country: "US",
        lat: 42.3314,
        lon: -83.0458,
        time: "2026-12-01T10:00:00Z",
      },
      {
        id: "s2",
        user: "u1",
        userName: "Alice",
        status: "success",
        city: "London",
        country: "UK",
        lat: 51.5074,
        lon: -0.1278,
        time: "2026-12-01T10:30:00Z",
      },
    ];

    const findings = findImpossibleTravel(signIns);
    expect(findings).toHaveLength(1);
    expect(findings[0].user).toBe("u1");
    expect(findings[0].from.city).toBe("Detroit");
    expect(findings[0].to.city).toBe("London");
    expect(findings[0].speedKmh).toBeGreaterThan(900);
  });
});
