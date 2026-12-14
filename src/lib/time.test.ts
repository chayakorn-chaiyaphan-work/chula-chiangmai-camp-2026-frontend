import { describe, expect, it } from "vitest";
import { recordServerTime, serverNow, serverOffset } from "./time";

describe("server time", () => {
  it("follows the server clock, not the device clock", () => {
    const deviceNow = Date.now();
    recordServerTime(new Date(deviceNow + 5 * 60_000).toISOString(), deviceNow);
    expect(serverOffset()).toBe(5 * 60_000);
    expect(Math.abs(serverNow() - (Date.now() + 5 * 60_000))).toBeLessThan(50);
  });

  it("ignores an unreadable serverTime", () => {
    const before = serverOffset();
    recordServerTime("not-a-date");
    expect(serverOffset()).toBe(before);
  });
});
