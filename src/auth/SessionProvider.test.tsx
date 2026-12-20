import { render, waitFor, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";


const fake = vi.hoisted(() => ({
  init: vi.fn(), me: vi.fn(), login: vi.fn(), isLoggedIn: () => true, getIDToken: () => "test",
}));
vi.mock("@line/liff", () => ({ default: fake }));
vi.mock("../api/endpoints", () => ({ endpoints: fake }));

afterEach(() => {
  cleanup();
  vi.resetModules(); // Each test simulates a fresh LIFF document.
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  window.history.replaceState({}, "", "/");
});

it.each(["/admin/checkin", "/staff/my-group", "/special", "/emergency"])("initializes a LIFF redirect before reusing a session for %s", async (path) => {
  vi.stubEnv("VITE_LIFF_ID", "123-abc");
  window.history.replaceState({}, "", "/?liff.state=" + encodeURIComponent(path));
  fake.me.mockResolvedValueOnce({});
  const { SessionProvider } = await import("./SessionProvider");
  render(<SessionProvider><div /></SessionProvider>);
  await waitFor(() => expect(fake.me).toHaveBeenCalledOnce());
  expect(fake.init).toHaveBeenCalledOnce();
  expect(fake.init.mock.invocationCallOrder[0]).toBeLessThan(fake.me.mock.invocationCallOrder[0]);
  expect(fake.login).not.toHaveBeenCalled();
});

it("preserves the fast path for an ordinary web session", async () => {
  fake.me.mockResolvedValueOnce({});
  const { SessionProvider } = await import("./SessionProvider");
  render(<SessionProvider><div /></SessionProvider>);
  await waitFor(() => expect(fake.me).toHaveBeenCalledOnce());
  expect(fake.init).not.toHaveBeenCalled();
});

it("uses one initialization for a new LINE session", async () => {
  vi.stubEnv("VITE_LIFF_ID", "123-abc");
  window.history.replaceState({}, "", "/?liff.state=%2Fgroup");
  const { ApiError } = await import("../api/client");
  const unauthorized = Object.assign(Object.create(ApiError.prototype), { status: 401 });
  fake.me.mockRejectedValueOnce(unauthorized).mockResolvedValueOnce({});
  const { SessionProvider } = await import("./SessionProvider");
  render(<SessionProvider><div /></SessionProvider>);
  await waitFor(() => expect(fake.login).toHaveBeenCalledWith("test"));
  expect(fake.init).toHaveBeenCalledOnce();
});

it("shares initialization between authentication and scanning, retrying a failed init", async () => {
  vi.stubEnv("VITE_LIFF_ID", "123-abc");
  const { initLiff } = await import("../lib/liff");
  fake.init.mockRejectedValueOnce(new Error("offline"));
  await expect(initLiff()).rejects.toThrow("offline");
  await Promise.all([initLiff(), initLiff()]);
  expect(fake.init).toHaveBeenCalledTimes(2);
});
