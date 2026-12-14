import { describe, expect, it } from "vitest";
import { hasInvalidScore, parseInteger, parseScore, scoreEntries } from "./score";

describe("score input", () => {
  it("treats empty and zero as no score, negatives as deductions", () => {
    expect(parseScore("")).toEqual({ ok: true, value: null });
    expect(parseScore("  0 ")).toEqual({ ok: true, value: null });
    expect(parseScore("-5")).toEqual({ ok: true, value: -5 });
    expect(parseScore("−10")).toEqual({ ok: true, value: -10 });
    expect(parseScore("30")).toEqual({ ok: true, value: 30 });
  });

  it("rejects decimals and text", () => {
    expect(parseScore("1.5").ok).toBe(false);
    expect(parseScore("abc").ok).toBe(false);
    expect(hasInvalidScore(["10", "", "x"])).toBe(true);
    expect(hasInvalidScore(["10", "", "-3"])).toBe(false);
  });

  it("only sends filled, non-zero rows", () => {
    expect(scoreEntries([{ key: "g1", raw: "20" }, { key: "g2", raw: "" }, { key: "g3", raw: "0" }, { key: "g4", raw: "-5" }]))
      .toEqual([{ key: "g1", points: 20 }, { key: "g4", points: -5 }]);
  });

  it("keeps 0 when setting a total directly", () => {
    expect(parseInteger("0")).toBe(0);
    expect(parseInteger("")).toBeNull();
  });
});
