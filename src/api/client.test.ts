import { endpoints } from "./endpoints";
import { adminDashboardQuery } from "./queries";
import { afterEach, describe, expect, it, vi } from "vitest";
import { serverOffset } from "../lib/time";
import { ApiError, apiRequest } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("always sends browser credentials and unwraps the data envelope", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { status: "ok" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest<{ status: string }>("/health")).resolves.toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.objectContaining({ credentials: "include" }));
  });

  it("records meta.serverTime so countdowns follow the server clock", async () => {
    const ahead = new Date(Date.now() + 10 * 60_000).toISOString();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: null, meta: { serverTime: ahead } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })));

    await apiRequest("/me");
    expect(Math.round(serverOffset() / 60_000)).toBe(10);
  });

  it("preserves safe API error details for forms", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: {
        code: "VALIDATION_ERROR",
        message: "invalid request",
        requestId: "request-1",
        details: { firstName: "is required" },
      },
    }), { status: 400, headers: { "Content-Type": "application/json" } })));

    const error = await apiRequest("/link/preview", { method: "POST", body: "{}" }).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: "VALIDATION_ERROR", requestId: "request-1", details: { firstName: "is required" } });
  });
});

it("keeps names out of all three roster request URLs", async () => {
  const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response('{"data":{}}', {
    headers: { "Content-Type": "application/json" },
  })));
  vi.stubGlobal("fetch", fetchMock);
  const q = "ทดสอบ + &";
  await endpoints.directory({ type: "participant", q });
  await endpoints.myGroupParticipants({ q });
  await endpoints.presence({ type: "staff", q });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  for (const [path, init] of fetchMock.mock.calls) {
    expect(new URL(path, "https://example.org").searchParams.has("q")).toBe(false);
    expect(decodeURIComponent(init.headers.get("X-Roster-Search"))).toBe(q);
    expect(init.cache).toBe("no-store");
  }
});

it("refreshes dashboard counts on both admin screens", () => {
  expect(adminDashboardQuery.refetchInterval).toBe(30_000);
  expect(adminDashboardQuery.refetchOnWindowFocus).toBe(true);
});
