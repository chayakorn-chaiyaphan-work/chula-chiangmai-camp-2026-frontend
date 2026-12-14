import { describe, expect, it } from "vitest";
import { initials } from "./format";

describe("initials", () => {
  it("drops น้อง/พี่ and suffixes", () => {
    expect(initials("น้องต้นกล้า · ชื่อ1")).toBe("ต");
    expect(initials("พี่มิ้นท์")).toBe("ม");
    expect(initials("")).toBe("•");
  });
});
