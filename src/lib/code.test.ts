import { describe, expect, it } from "vitest";
import { isCompleteCode, normalizeCode } from "./code";

describe("normalizeCode", () => {
  it("adds the prefix and dash and uppercases", () => {
    expect(normalizeCode("7k4q2")).toBe("CC-7K4Q2");
    expect(normalizeCode("cc-7k4q2")).toBe("CC-7K4Q2");
    expect(normalizeCode("CC 7K4 Q2")).toBe("CC-7K4Q2");
  });

  it("keeps the staff prefix from a scanned or typed staff code", () => {
    expect(normalizeCode("ST-M2KDR")).toBe("ST-M2KDR");
    expect(normalizeCode("stm2kdr")).toBe("ST-M2KDR");
    expect(normalizeCode("m2kdr", "ST")).toBe("ST-M2KDR");
  });

  it("does not mistake a body starting with ST for a staff code", () => {
    expect(normalizeCode("STK2M")).toBe("CC-STK2M");
  });

  it("drops characters outside the code alphabet", () => {
    expect(normalizeCode("CC-01OIL7K")).toBe("CC-7K");
    expect(normalizeCode("")).toBe("");
    expect(normalizeCode("CC")).toBe("");
    expect(normalizeCode("CC-")).toBe("CC-");
  });

  it("knows when a code is complete", () => {
    expect(isCompleteCode("CC-7K4Q2", "CC")).toBe(true);
    expect(isCompleteCode("ST-7K4Q2", "CC")).toBe(false);
    expect(isCompleteCode("CC-7K4")).toBe(false);
  });
});
