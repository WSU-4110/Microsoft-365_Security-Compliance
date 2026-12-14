// Unit tests for the data source classes in securityDataSources.js (Jad Sammoudi)
//
// MockDataSource:  getSecureScore, getMfaRegistration, getManagedDevices,
//                  setAccountEnabled, deviceAction, updateAlert
// GraphDataSource: getToken, graphRequest, graphGet
//
// Every test makes its own data source in beforeEach, so tests don't depend on each other.
// GraphDataSource tests replace fetch with a Jest mock, so nothing goes to the internet.

const { MockDataSource, GraphDataSource } = require("../securityDataSources");
const { CLIENTS } = require("../data/clients");

const byId = (id) => CLIENTS.find((c) => c.id === id);

describe("MockDataSource", () => {
  let ds;

  beforeEach(() => {
    ds = new MockDataSource(byId("harbor-point"));
  });

  describe("getSecureScore", () => {
    test("returns the latest score from the score history", async () => {
      const history = ds.tenant.scoreHistory;
      const latest = history[history.length - 1];

      const result = await ds.getSecureScore();

      expect(result.currentScore).toBe(latest.score);
      expect(result.lastUpdated).toBe(latest.date);
    });

    test("always reports a max score of 100 and a score inside 0 to 100", async () => {
      const result = await ds.getSecureScore();

      expect(result.maxScore).toBe(100);
      expect(result.currentScore).toBeGreaterThanOrEqual(0);
      expect(result.currentScore).toBeLessThanOrEqual(100);
      expect(result.categoryScores).toEqual({});
    });

    test("follows the history when a new score is added", async () => {
      ds.tenant.scoreHistory.push({ date: "2026-12-01T00:00:00.000Z", score: 77, maxScore: 100 });

      const result = await ds.getSecureScore();

      expect(result.currentScore).toBe(77);
      expect(result.lastUpdated).toBe("2026-12-01T00:00:00.000Z");
    });
  });

  describe("getMfaRegistration", () => {
    test("returns one row per user", async () => {
      const rows = await ds.getMfaRegistration();

      expect(rows).toHaveLength(ds.tenant.users.length);
    });

    test("only returns the MFA fields and nothing extra", async () => {
      const rows = await ds.getMfaRegistration();

      for (const row of rows) {
        expect(Object.keys(row).sort()).toEqual(["id", "isAdmin", "mfaRegistered", "name", "upn"]);
      }
    });

    test("matches each user's real MFA status", async () => {
      const user = ds.tenant.users[0];
      user.mfaRegistered = false;

      const rows = await ds.getMfaRegistration();

      expect(rows.find((r) => r.id === user.id).mfaRegistered).toBe(false);
    });
  });

  describe("getManagedDevices", () => {
    test("returns all devices while they are all active", async () => {
      const devices = await ds.getManagedDevices();

      expect(devices).toHaveLength(ds.tenant.devices.length);
      expect(devices.every((d) => d.state === "active")).toBe(true);
    });

    test("leaves out retired and wiped devices", async () => {
      ds.tenant.devices[0].state = "retired";
      ds.tenant.devices[1].state = "wiped";

      const devices = await ds.getManagedDevices();

      expect(devices).toHaveLength(ds.tenant.devices.length - 2);
      expect(devices.map((d) => d.id)).not.toContain(ds.tenant.devices[0].id);
      expect(devices.map((d) => d.id)).not.toContain(ds.tenant.devices[1].id);
    });

    test("returns a copy so changing the result doesn't change the tenant", async () => {
      const devices = await ds.getManagedDevices();
      devices[0].state = "wiped";

      expect(ds.tenant.devices[0].state).toBe("active");
    });
  });

  describe("setAccountEnabled", () => {
    test("disables a user's account", async () => {
      const user = ds.tenant.users[0];

      await ds.setAccountEnabled(user.id, false);

      expect(ds.tenant.users[0].accountEnabled).toBe(false);
    });

    test("enables the account again", async () => {
      const user = ds.tenant.users[0];
      await ds.setAccountEnabled(user.id, false);

      await ds.setAccountEnabled(user.id, true);

      expect(ds.tenant.users[0].accountEnabled).toBe(true);
    });

    test("only changes the user that was picked", async () => {
      const before = ds.tenant.users.slice(1).map((u) => u.accountEnabled);

      await ds.setAccountEnabled(ds.tenant.users[0].id, false);

      expect(ds.tenant.users.slice(1).map((u) => u.accountEnabled)).toEqual(before);
    });

    test("throws when the user doesn't exist", async () => {
      await expect(ds.setAccountEnabled("no-such-user", false)).rejects.toThrow("User no-such-user not found");
    });
  });

  describe("deviceAction", () => {
    test("sync updates lastSync and records the action", async () => {
      const id = ds.tenant.devices[0].id;

      const result = await ds.deviceAction(id, "sync");

      expect(result).toEqual({ queued: true });
      expect(ds.tenant.devices[0].lastAction.action).toBe("sync");
      expect(ds.tenant.devices[0].lastSync).toBe(ds.tenant.devices[0].lastAction.at);
    });

    test("locate returns the device location", async () => {
      const id = ds.tenant.devices[0].id;

      const result = await ds.deviceAction(id, "locate");

      expect(result.location.source).toBe("Intune Locate device");
      expect(result.location.at).toBeDefined();
    });

    test("retire and wipe change the device state", async () => {
      const [first, second] = ds.tenant.devices;

      await ds.deviceAction(first.id, "retire");
      await ds.deviceAction(second.id, "wipe");

      expect(first.state).toBe("retired");
      expect(second.state).toBe("wiped");
    });

    test("an unknown action throws and leaves the device alone", async () => {
      const device = ds.tenant.devices[0];
      const before = JSON.stringify(device);

      await expect(ds.deviceAction(device.id, "explode")).rejects.toThrow("Unknown device action: explode");
      expect(JSON.stringify(device)).toBe(before);
    });

    test("throws when the device doesn't exist", async () => {
      await expect(ds.deviceAction("no-such-device", "sync")).rejects.toThrow("Device no-such-device not found");
    });
  });

  describe("updateAlert", () => {
    test("changes the status and who it's assigned to", async () => {
      const alert = ds.tenant.alerts[0];

      await ds.updateAlert(alert.id, { status: "resolved", assignedTo: "jad@northwatch.local" });

      expect(alert.status).toBe("resolved");
      expect(alert.assignedTo).toBe("jad@northwatch.local");
    });

    test("updates the 'updated' time", async () => {
      const alert = ds.tenant.alerts[0];
      alert.updated = "2000-01-01T00:00:00.000Z";

      await ds.updateAlert(alert.id, { status: "inProgress" });

      expect(alert.updated).not.toBe("2000-01-01T00:00:00.000Z");
      expect(new Date(alert.updated).toString()).not.toBe("Invalid Date");
    });

    test("leaves fields that weren't changed alone", async () => {
      const alert = ds.tenant.alerts[0];
      const { title, severity } = alert;

      await ds.updateAlert(alert.id, { status: "resolved" });

      expect(alert.title).toBe(title);
      expect(alert.severity).toBe(severity);
    });

    test("throws when the alert doesn't exist", async () => {
      await expect(ds.updateAlert("no-such-alert", { status: "resolved" })).rejects.toThrow("Alert no-such-alert not found");
    });
  });
});

describe("GraphDataSource", () => {
  let ds;
  const realFetch = global.fetch;

  // Builds a fake fetch response
  const reply = (status, body) => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  });

  beforeEach(() => {
    ds = new GraphDataSource("tenant-123", "client-abc", "secret-xyz");
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  describe("getToken", () => {
    test("asks Microsoft for a token and returns it", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, { access_token: "token-1", expires_in: 3600 }));

      const token = await ds.getToken();

      expect(token).toBe("token-1");
      const [url, options] = global.fetch.mock.calls[0];
      expect(url).toBe("https://login.microsoftonline.com/tenant-123/oauth2/v2.0/token");
      expect(options.method).toBe("POST");
      expect(options.body.get("client_id")).toBe("client-abc");
      expect(options.body.get("grant_type")).toBe("client_credentials");
    });

    test("reuses the saved token instead of asking again", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, { access_token: "token-1", expires_in: 3600 }));

      await ds.getToken();
      const second = await ds.getToken();

      expect(second).toBe("token-1");
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    test("gets a new token when the old one is about to expire", async () => {
      const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
      global.fetch
        .mockResolvedValueOnce(reply(200, { access_token: "token-1", expires_in: 3600 }))
        .mockResolvedValueOnce(reply(200, { access_token: "token-2", expires_in: 3600 }));
      await ds.getToken();

      now.mockReturnValue(1_000_000 + 3600 * 1000 - 30_000); // 30 seconds left
      const token = await ds.getToken();

      expect(token).toBe("token-2");
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    test("throws a clear error when Microsoft says no", async () => {
      global.fetch.mockResolvedValueOnce(reply(400, { error: "invalid_client", error_description: "Bad secret" }));

      await expect(ds.getToken()).rejects.toThrow("Could not get a Graph token: Bad secret");
    });
  });

  describe("graphRequest", () => {
    beforeEach(() => {
      // Skip the token call so these tests only check graphRequest
      jest.spyOn(ds, "getToken").mockResolvedValue("test-token");
    });

    test("sends the token and returns the JSON body", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, { value: [1, 2] }));

      const data = await ds.graphRequest("GET", "/users");

      expect(data).toEqual({ value: [1, 2] });
      const [url, options] = global.fetch.mock.calls[0];
      expect(url).toBe("https://graph.microsoft.com/v1.0/users");
      expect(options.headers.Authorization).toBe("Bearer test-token");
      expect(options.body).toBeUndefined();
    });

    test("sends a body as JSON for PATCH", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, {}));

      await ds.graphRequest("PATCH", "/users/u1", { accountEnabled: false });

      expect(global.fetch.mock.calls[0][1].body).toBe('{"accountEnabled":false}');
    });

    test("uses a full URL as is", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, {}));

      await ds.graphRequest("GET", "https://graph.microsoft.com/beta/devices");

      expect(global.fetch.mock.calls[0][0]).toBe("https://graph.microsoft.com/beta/devices");
    });

    test("returns null for 204 and 202 responses", async () => {
      global.fetch.mockResolvedValueOnce(reply(204, null)).mockResolvedValueOnce(reply(202, null));

      expect(await ds.graphRequest("POST", "/a")).toBeNull();
      expect(await ds.graphRequest("POST", "/b")).toBeNull();
    });

    test("throws with Graph's error message when the call fails", async () => {
      global.fetch.mockResolvedValueOnce(reply(403, { error: { message: "Insufficient privileges" } }));

      await expect(ds.graphRequest("GET", "/users?$top=5")).rejects.toThrow("Graph GET /users failed: Insufficient privileges");
    });
  });

  describe("graphGet", () => {
    beforeEach(() => {
      jest.spyOn(ds, "getToken").mockResolvedValue("test-token");
    });

    test("returns the raw response for a single call", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, { id: "org-1" }));

      expect(await ds.graphGet("/organization")).toEqual({ id: "org-1" });
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    test("follows nextLink and joins every page", async () => {
      global.fetch
        .mockResolvedValueOnce(reply(200, { value: [1, 2], "@odata.nextLink": "https://graph.microsoft.com/v1.0/users?page=2" }))
        .mockResolvedValueOnce(reply(200, { value: [3] }));

      const items = await ds.graphGet("/users", true);

      expect(items).toEqual([1, 2, 3]);
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    test("stops paging once maxItems is reached", async () => {
      global.fetch.mockResolvedValue(reply(200, { value: [1, 2], "@odata.nextLink": "https://graph.microsoft.com/v1.0/next" }));

      const items = await ds.graphGet("/users", true, 4);

      expect(items).toHaveLength(4);
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    test("returns an empty list when a page has no value", async () => {
      global.fetch.mockResolvedValueOnce(reply(200, {}));

      expect(await ds.graphGet("/users", true)).toEqual([]);
    });
  });
});
