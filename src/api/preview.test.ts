import { expect, it, vi } from "vitest";
import { api } from "./client";
import { startExample } from "./preview";
import { resolveRole } from "../auth/role";

it("isolates all role previews from the network and blocks writes", async () => {
  const network = vi.spyOn(globalThis, "fetch");
  try {
    for (const role of ["participant", "mentor", "activity", "staff"] as const) {
      const me = startExample(role);
      expect(resolveRole(me)).toBe(role);
      expect(await api.get("/me")).toEqual(me);
      expect(await api.get("/admin/users")).toEqual([]);
      await expect(api.post("/admin/view-as", {})).rejects.toThrow();
    }
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});
