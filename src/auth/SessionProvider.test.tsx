import { render, waitFor, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SessionProvider } from "./SessionProvider";
import { ApiError } from "../api/client";

const fake = vi.hoisted(() => ({
  init: vi.fn(), me: vi.fn(), login: vi.fn(), isLoggedIn: () => true, getIDToken: () => "test",
}));
vi.mock("@line/liff", () => ({ default: fake }));
vi.mock("../api/endpoints", () => ({ endpoints: fake }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  window.history.replaceState({}, "", "/");
});

it.each(["/admin/checkin", "/staff/my-group", "/special", "/emergency"])("initializes a LIFF redirect before reusing a session for %s", async (path) => {
  vi.stubEnv("VITE_LIFF_ID", "123-abc");
  window.history.replaceState({}, "", "/?liff.state=" + encodeURIComponent(path));
  fake.me.mockResolvedValueOnce({});
  render(<SessionProvider><div /></SessionProvider>);
  await waitFor(() => expect(fake.me).toHaveBeenCalledOnce());
  expect(fake.init).toHaveBeenCalledOnce();
  expect(fake.init.mock.invocationCallOrder[0]).toBeLessThan(fake.me.mock.invocationCallOrder[0]);
  expect(fake.login).not.toHaveBeenCalled();
});

it("preserves the fast path for an ordinary web session", async () => {
  fake.me.mockResolvedValueOnce({});
  render(<SessionProvider><div /></SessionProvider>);
  await waitFor(() => expect(fake.me).toHaveBeenCalledOnce());
  expect(fake.init).not.toHaveBeenCalled();
});

it("uses one initialization for a new LINE session", async () => {
  vi.stubEnv("VITE_LIFF_ID", "123-abc");
  window.history.replaceState({}, "", "/?liff.state=%2Fgroup");
  const unauthorized = Object.assign(Object.create(ApiError.prototype), { status: 401 });
  fake.me.mockRejectedValueOnce(unauthorized).mockResolvedValueOnce({});
  render(<SessionProvider><div /></SessionProvider>);
  await waitFor(() => expect(fake.login).toHaveBeenCalledWith("test"));
  expect(fake.init).toHaveBeenCalledOnce();
});
