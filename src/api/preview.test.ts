import { expect, it, vi } from "vitest";
import { endpoints } from "./endpoints";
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

it("uses shared camp data while restricting participant visibility and filtering synthetic people", async () => {
  startExample("participant", {
    schedule: [{ name: "Camp", status: "published", staffNotes: "private" }, { status: "draft" }],
    special: [{ status: "draft" }, { title: "Game", status: "open", createdBy: { name: "Private" } }],
    news: [{ status: "published", audience: "staff" }],
    board: { visible: true, entries: [{ rank: 1 }] }, settings: { scoreboardVisible: false },
  });
  expect(await api.get("/schedule")).toEqual([{ name: "Camp", status: "published" }]);
  expect(await api.get("/special-activities")).toEqual([{ title: "Game", status: "open" }]);
  expect(await api.get("/announcements")).toEqual([]);
  expect(await api.get("/scoreboard")).toEqual({ visible: false, entries: [] });
  startExample("mentor");
  expect(await api.get("/directory?tags=halal")).toMatchObject({ items: [{ id: "sample-child" }] });
  expect(await api.get("/staff/my-group/participants?attention=true")).toHaveLength(1);
  await expect(api.post("/staff/special-activities", {})).rejects.toThrow();
});

it("keeps activity changes local to one preview", async () => {
  const path = "/staff/special-activities";
  startExample("activity");
  const item = await api.post<{ id: string }>(path, { title: "Demo" });
  await api.post(path + "/" + item.id + "/open");
  expect(await api.get(path + "?status=open")).toMatchObject([{ title: "Demo" }]);
  startExample("activity");
  expect(await api.get(path)).toEqual([]);
});

it("simulates evidence submission without uploading", async () => {
  startExample("participant", { special: [{ id: "game", status: "open" }] });
  const form = new FormData();
  form.set("text", "example");
  await api.post("/special-activities/game/submissions", form);
  expect(await api.get("/special-activities/game")).toMatchObject({ mySubmission: { status: "pending" } });
  await expect(api.post("/special-activities/game/submissions", form)).rejects.toThrow();
});

it("opens the other camper by userId and only shares public profile fields", async () => {
  const me = startExample("participant");
  const { members = [] } = await endpoints.myGroup();
  expect(members.filter(m => m.userId === me.user?.id)).toHaveLength(1);
  const peer = members.find(m => m.userId !== me.user?.id);
  expect(peer?.userId).toBeTruthy();
  const friend = await endpoints.friend(peer!.userId!);
  expect(friend).toEqual(peer);
  expect(friend.nickname).toBe("ฝน");
  expect(friend).not.toHaveProperty("phone");
  expect(friend).not.toHaveProperty("medicalConditions");
  await expect(endpoints.friend("undefined")).rejects.toThrow();
  startExample("participant", { settings: { features: { friendProfiles: false } } });
  await expect(endpoints.friend(peer!.userId!)).rejects.toThrow();
});
