import { describe, expect, it } from "vitest";
import { isCompleteCode, normalizeCode } from "./code";

describe("roster codes", () => {
  it("preserves leading zeros and explicit prefixes", () => {
    expect(normalizeCode("001")).toBe("N001");
    expect(normalizeCode("010", "P")).toBe("P010");
    expect(normalizeCode(" p100 ")).toBe("P100");
    expect(isCompleteCode("P001", "N")).toBe(false);
    expect(isCompleteCode("N999", "N")).toBe(true);
  });
  it.each(["N000","P000","N1","N0012","CC-ABCDE","P-100",""])("rejects %s", raw => {
    expect(isCompleteCode(normalizeCode(raw))).toBe(false);
  });
});
