import { expect, it, vi } from "vitest";
import { endpoints } from "./endpoints";
import { api } from "./client";
import { startExample } from "./previewExample";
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
  expect(await api.get("/schedule")).toEqual([]);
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
  await api.delete(path + "/" + item.id);
  expect(await api.get(path)).toEqual([]);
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
  const { members = [], participantCount } = await endpoints.myGroup();
  expect(participantCount).toBe(members.length + 1);
  expect(members.filter(m => m.userId === me.user?.id)).toHaveLength(0);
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

it("counts only filtered people present for meals, including overlapping allergies", async () => {
  startExample("mentor");
  const all = await endpoints.directory({ type: "all" });
  expect(all.total).toBe(5);
  expect(all.mealSummary).toEqual({
    all: { total: 4, staff: 3, participants: 1 },
    normal: { total: 2, staff: 2, participants: 0 },
    halal: { total: 1, staff: 0, participants: 1 },
    foodAllergy: { total: 1, staff: 0, participants: 1 },
    vegetarian: { total: 1, staff: 1, participants: 0 },
  });
  const result = await endpoints.directory({ type: "all", tags: ["halal"] });
  expect(result.total).toBe(1);
  expect(result.counts?.vegetarian).toBe(1);
  expect(result.mealSummary?.vegetarian).toBeUndefined();
  expect((await endpoints.directory({ type: "participant" })).mealSummary).toBeNull();
});

it("filters preview presence by group, status, department and name", async () => {
  startExample("activity");
  const groupId = (await endpoints.scoreboard()).entries?.[0]?.group?.id;
  expect(groupId).toBe("sample-group");
  const result = await endpoints.presence({ type: "participant", groupId, status: "temporarily_out", q: "ฝน" });
  expect(result.items).toMatchObject([{ subject: { nickname: "ฝน" }, status: "temporarily_out" }]);
  expect(result.summary).toEqual({ temporarily_out: 1 });
  expect((await endpoints.presence({ type: "participant", groupId: "other" })).items).toEqual([]);
  expect((await endpoints.presence({ type: "staff", department: "ACTIVITY" })).items).toEqual([]);
  expect((await endpoints.presence({ type: "staff", department: "GROUP" })).summary).toEqual({ in_camp: 3 });
});

it("respects the emergency flag and resets faculty results on a new preview", async () => {
  const me = startExample("participant", { settings: { features: { emergencyButton: true } }, facultyStatus: "revealed" });
  expect(me.features?.emergencyButton).toBe(true);
  expect(await endpoints.myFaculty()).toMatchObject({ status: "revealed", results: { faculty3: expect.any(String) } });
  const next = startExample("participant", { settings: { features: { emergencyButton: false } } });
  expect(next.features?.emergencyButton).toBe(false);
  expect(await endpoints.myFaculty()).toEqual({ status: "pending", revealAt: null });
});

it("exposes only synthetic read-only evidence to activity staff", async () => {
  const network = vi.spyOn(globalThis, "fetch");
  try {
    startExample("activity", { special: [{ title: "Game", status: "open", createdBy: { name: "Private" } }] });
    for (const status of ["pending", "approved", "rejected"]) {
      const items = await endpoints.staffSubmissions(status);
      expect(items).toHaveLength(1);
      const item = await endpoints.staffSubmission(items[0].id!);
      expect(item).toEqual(items[0]);
      expect(item.status).toBe(status);
      expect(JSON.stringify(item)).not.toContain("Private");
      if (status === "pending") expect(item.specialActivity?.title).toBe("Game");
      await expect(endpoints.admin.approve(item.id!)).rejects.toThrow();
    }
    startExample("mentor");
    expect(await endpoints.staffSubmissions("pending")).toEqual([]);
    await expect(endpoints.staffSubmission("sample-pending")).rejects.toThrow();
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});

it("hides internal plans and schedule links from participant previews", async () => {
  const image = { id: "1", category: "activity" as const, title: "Plan", staffOnly: false,
    activityIds: ["internal"], imageUrl: "/image", description: "", location: "", updatedAt: "", sortOrder: 0 };
  const map = { items: [image, { ...image, id: "2", staffOnly: true }] };
  startExample("participant", { map });
  expect(await endpoints.campMap()).toEqual({ items: [{ ...image, activityIds: [] }] });
  startExample("staff", { map });
  expect(await endpoints.campMap()).toEqual(map);
});

it("shows both fellow mentors and the assigned group in the mentor preview", async () => {
  const me = startExample("mentor");
  const groupId = me.staff?.profile?.group?.id;
  const { items } = await endpoints.directory({ type: "all", groupId });
  const others = items?.filter(p => p.type === "staff" && p.id !== me.staff?.profile?.id);
  expect(others?.map(p => p.nickname)).toEqual(["พิม", "เมฆ"]);
  for (const p of others ?? []) {
    expect(await endpoints.staffDetail(p.id!)).toMatchObject({ nickname: p.nickname, group: { id: groupId } });
  }
  expect(await endpoints.scoreboard()).toMatchObject({ visible: true, entries: [{ group: { id: groupId } }] });
});
