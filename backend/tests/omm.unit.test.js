const express = require("express");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { createAuthRouter, requireAuth, requireRole } = require("../auth");
const { toCsv } = require("../csv");
const { findImpossibleTravel } = require("../geo");

let TEST_SECRET;
let originalSecret;

beforeAll(() => {
  originalSecret = process.env.JWT_SECRET;
  TEST_SECRET = `test-jwt-secret-${Date.now()}`;
  process.env.JWT_SECRET = TEST_SECRET;
});

afterAll(() => {
  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
});

function makeRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("Test 1: requireAuth", () => {
  test("rejects missing, wrong-secret, or expired tokens with 401 and allows valid Bearer token", () => {
    const resMissing = makeRes();
    const nextMissing = jest.fn();
    requireAuth({ headers: {} }, resMissing, nextMissing);
    expect(resMissing.status).toHaveBeenCalledWith(401);
    expect(nextMissing).not.toHaveBeenCalled();

    const wrongSecretToken = jwt.sign(
      { userId: 1, email: "admin@test.com", role: "admin" },
      "wrong-secret-key"
    );
    const resWrongSecret = makeRes();
    const nextWrongSecret = jest.fn();
    requireAuth(
      { headers: { authorization: `Bearer ${wrongSecretToken}` } },
      resWrongSecret,
      nextWrongSecret
    );
    expect(resWrongSecret.status).toHaveBeenCalledWith(401);
    expect(nextWrongSecret).not.toHaveBeenCalled();

    const expiredToken = jwt.sign(
      { userId: 1, email: "admin@test.com", role: "admin" },
      TEST_SECRET,
      { expiresIn: -10 }
    );
    const resExpired = makeRes();
    const nextExpired = jest.fn();
    requireAuth(
      { headers: { authorization: `Bearer ${expiredToken}` } },
      resExpired,
      nextExpired
    );
    expect(resExpired.status).toHaveBeenCalledWith(401);
    expect(nextExpired).not.toHaveBeenCalled();

    const validToken = jwt.sign(
      { userId: 1, email: "admin@test.com", role: "admin" },
      TEST_SECRET
    );
    const reqValid = { headers: { authorization: `Bearer ${validToken}` } };
    const resValid = makeRes();
    const nextValid = jest.fn();
    requireAuth(reqValid, resValid, nextValid);
    expect(nextValid).toHaveBeenCalledTimes(1);
    expect(reqValid.user.role).toBe("admin");
  });
});

describe("Test 2: requireRole", () => {
  test("blocks unauthorized roles and missing req.user with 403 and permits admin and analyst roles", () => {
    const middleware = requireRole("admin", "analyst");

    const resDenied = makeRes();
    const nextDenied = jest.fn();
    middleware({ user: { role: "viewer" } }, resDenied, nextDenied);
    expect(resDenied.status).toHaveBeenCalledWith(403);
    expect(nextDenied).not.toHaveBeenCalled();

    const resNoUser = makeRes();
    const nextNoUser = jest.fn();
    middleware({}, resNoUser, nextNoUser);
    expect(resNoUser.status).toHaveBeenCalledWith(403);
    expect(nextNoUser).not.toHaveBeenCalled();

    const resAdmin = makeRes();
    const nextAdmin = jest.fn();
    middleware({ user: { role: "admin" } }, resAdmin, nextAdmin);
    expect(nextAdmin).toHaveBeenCalledTimes(1);

    const resAnalyst = makeRes();
    const nextAnalyst = jest.fn();
    middleware({ user: { role: "analyst" } }, resAnalyst, nextAnalyst);
    expect(nextAnalyst).toHaveBeenCalledTimes(1);
  });
});

describe("Test 3: createAuthRouter POST /register", () => {
  test("allows first bootstrap user without token and assigns admin role", async () => {
    const mockStore = {
      countUsers: jest.fn().mockResolvedValue(0),
      findUserByEmail: jest.fn().mockResolvedValue(null),
      createUser: jest.fn().mockResolvedValue({ id: 1 }),
    };

    const app = express();
    app.use(express.json());
    app.use("/auth", createAuthRouter(mockStore));

    const firstUser = await request(app)
      .post("/auth/register")
      .send({ email: "first@test.com", password: "StrongPassword1!" });

    expect(firstUser.status).toBe(201);
    expect(firstUser.body).toEqual({ success: true, role: "admin" });
    expect(mockStore.createUser).toHaveBeenCalledWith(
      "first@test.com",
      expect.any(String),
      "admin"
    );
  });

  test("rejects non-admin registration with 403, validates bad inputs, and allows admin to register", async () => {
    const mockStore = {
      countUsers: jest.fn().mockResolvedValue(1),
      findUserByEmail: jest.fn().mockResolvedValue(null),
      createUser: jest.fn().mockResolvedValue({ id: 2 }),
    };

    const app = express();
    app.use(express.json());
    app.use("/auth", createAuthRouter(mockStore));

    const viewerToken = jwt.sign(
      { userId: 2, email: "viewer@test.com", role: "viewer" },
      TEST_SECRET
    );
    const blocked = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${viewerToken}`)
      .send({ email: "new@test.com", password: "StrongPassword1!" });
    expect(blocked.status).toBe(403);

    const adminToken = jwt.sign(
      { userId: 1, email: "admin@test.com", role: "admin" },
      TEST_SECRET
    );

    const badEmail = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "not-an-email", password: "StrongPassword1!" });
    expect(badEmail.status).toBe(400);

    const weakPassword = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "weak@test.com", password: "short" });
    expect(weakPassword.status).toBe(400);

    mockStore.findUserByEmail.mockResolvedValueOnce({ id: 99, email: "dup@test.com" });
    const duplicate = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "dup@test.com", password: "StrongPassword1!" });
    expect(duplicate.status).toBe(409);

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
  test("returns 401 on wrong password and returns a verified JWT with email and role on valid credentials", async () => {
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
    expect(good.body.role).toBe("admin");

    const decoded = jwt.verify(good.body.token, TEST_SECRET);
    expect(decoded.email).toBe("admin@test.com");
    expect(decoded.role).toBe("admin");
  });
});

describe("Test 5: toCsv", () => {
  test("formats rows with UTF-8 BOM, quotes commas, and neutralizes =, +, -, and @ formula injection", () => {
    const rows = [
      { name: "Alice, Jr.", note: "=SUM(A1:A2)", tags: ["admin", "mfa"] },
      { name: "+Bob", note: "-10+2", tags: ["@cmd"] },
    ];
    const columns = [
      { label: "Name", value: "name" },
      { label: "Note", value: "note" },
      { label: "Tags", value: "tags" },
    ];

    const output = toCsv(rows, columns);
    expect(output.startsWith("\uFEFFName,Note,Tags\r\n")).toBe(true);
    expect(output).toContain('"Alice, Jr."');
    expect(output).toContain("'=SUM(A1:A2)");
    expect(output).toContain("'+Bob");
    expect(output).toContain("'-10+2");
    expect(output).toContain("'@cmd");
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
      {
        id: "s3",
        user: "u2",
        userName: "Bob",
        status: "success",
        city: "Detroit",
        country: "US",
        lat: 42.3314,
        lon: -83.0458,
        time: "2026-12-01T08:00:00Z",
      },
      {
        id: "s4",
        user: "u2",
        userName: "Bob",
        status: "success",
        city: "Chicago",
        country: "US",
        lat: 41.8781,
        lon: -87.6298,
        time: "2026-12-01T12:00:00Z",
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