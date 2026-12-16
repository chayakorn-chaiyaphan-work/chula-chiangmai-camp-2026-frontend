import { describe, expect, it } from "vitest";
import type { Me } from "../api/types";
import { homePath, resolveRole } from "./role";

const me = (partial: Record<string, unknown>) => partial as unknown as Me;

describe("resolveRole", () => {
  it("keeps ordinary staff out of mentor tabs", () => {
    expect(resolveRole(me({user:{role:"staff"},staff:{departments:["WELFARE"]}}))).toBe("staff");
  });
  it("maps each user to one shell", () => {
    expect(resolveRole(me({ user: { role: "participant" } }))).toBe("participant");
    expect(resolveRole(me({ user: { role: "staff" }, staff: { departments: ["GROUP"] } }))).toBe("mentor");
    expect(resolveRole(me({ user: { role: "staff" }, staff: { departments: ["GROUP", "ACTIVITY"] } }))).toBe("activity");
    expect(resolveRole(me({ user: { role: "admin" }, staff: { departments: ["ORGANIZER"] } }))).toBe("admin");
  });

  it("uses the impersonated role while an admin is viewing as someone", () => {
    expect(resolveRole(me({ user: { role: "admin" }, impersonating: { role: "participant" } }))).toBe("participant");
  });

  it("sends each role to its own home", () => {
    expect(homePath("participant")).toBe("/home");
    expect(homePath("mentor")).toBe("/staff");
    expect(homePath("admin")).toBe("/admin");
  });
});
