import { apiFetch } from "./api";

global.fetch = jest.fn();

describe("apiFetch", () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  test("returns data on successful request", async () => {
    const mockData = { success: true };

    fetch.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue(mockData),
    });

    const result = await apiFetch("/api/test");

    expect(result).toEqual(mockData);
  });

  test("adds authorization header when token exists", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({}),
    });

    await apiFetch("/api/test", {
      token: "abc123",
    });

    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer abc123",
        }),
      })
    );
  });

  test("throws network error when fetch fails", async () => {
    fetch.mockRejectedValue(new Error());

    await expect(
      apiFetch("/api/test")
    ).rejects.toThrow(
      "Can't reach the server"
    );
  });
});
