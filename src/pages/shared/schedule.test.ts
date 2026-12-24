import { expect, it } from "vitest";
import { scheduleDays, timeline } from "./schedule";

it("separates rehearsals by Bangkok date and orders timestamps with different offsets", () => {
  const days = scheduleDays([
    { id: "second", campDay: 0, startsAt: "2026-12-25T03:15:00Z" },
    { id: "test", campDay: 0, startsAt: "2026-12-20T09:25:00+07:00" },
    { id: "first", campDay: 0, startsAt: "2026-12-25T08:45:00+07:00", status: "draft" },
    { id: "cancelled", campDay: 0, startsAt: "2026-12-25T01:00:00Z", status: "cancelled" },
    { id: "midnight", campDay: 1, startsAt: "2026-12-25T17:00:00Z" },
  ]);
  expect(days.map(day => day.items.map(a => a.id))).toEqual([
    ["test"], ["first", "second"], ["midnight"],
  ]);
});

const [day] = scheduleDays([
  { id: "everyone", campDay: 1, startsAt: "2026-12-26T08:00:00+07:00", support: "ALL STAFF" },
  { id: "group", campDay: 1, startsAt: "2026-12-26T09:00:00+07:00", responsibleDepartments: ["GROUP"] },
  { id: "other", campDay: 1, startsAt: "2026-12-26T10:00:00+07:00" },
]);
const times = { openedAt: "2026-12-26T08:30:00+07:00", closesAt: "2026-12-26T08:50:00+07:00" };

it("inserts timed specials on their opening day without exposing drafts", () => {
  const slots = timeline(day, [
    { ...times, id: "special", status: "open" },
    { ...times, id: "draft", status: "draft" },
    { ...times, id: "prior", openedAt: "2026-12-25T08:00:00+07:00", status: "closed" },
  ]);
  expect(slots.map(s => s.activity.id)).toEqual(["everyone", "special", "group", "other"]);
});

it("keeps all-staff events and the user's department in the filtered schedule", () => {
  const slots = timeline(day, [{ ...times, id: "special", status: "open" }], ["GROUP"]);
  expect(slots.map(s => s.activity.id)).toEqual(["everyone", "group"]);
});

it("includes assigned tasks and central fallback without duplicating parallel activities", () => {
  const slot = { campDay: 0, startsAt: "2026-12-25T21:45:00+07:00" };
  const [date] = scheduleDays([
    { ...slot, id: "a", name: "Central event", departmentPlans: { GROUP: {}, PR: { main: true } } },
    { ...slot, id: "b", departmentPlans: { GROUP: { detail: "brief" } } },
    { ...slot, id: "c", departmentPlans: { AV: { detail: "audio" } } },
  ]);
  expect(timeline(date, [], ["GROUP", "PR"]).map(s => s.activity.id)).toEqual(["a", "b"]);
  expect(timeline(date, [], ["PR"]).map(s => s.activity.id)).toEqual(["a"]);
  expect(timeline(date, [], ["ACTIVITY"])).toHaveLength(0);
});

it("hides empty and free slots even with shared notes, colors or central assignments", () => {
  const slot = { campDay: 1, startsAt: "2026-12-26T09:30:00+07:00", support: "ALL STAFF" };
  const [date] = scheduleDays([
    { ...slot, id: "empty", departmentPlans: { REGISTRATION: { color: "FFFF00" } } },
    { ...slot, id: "free", departmentPlans: { REGISTRATION: { detail: " ว่าง ", note: "เกม" } } },
    { ...slot, id: "work", departmentPlans: { REGISTRATION: { detail: "ลงทะเบียน" } } },
  ]);
  expect(timeline(date, [], ["REGISTRATION"]).map(s => s.activity.id)).toEqual(["work"]);
  expect(timeline(date, [])).toHaveLength(3);
});
