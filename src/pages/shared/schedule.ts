import type {
  MainActivity,
  SpecialActivity,
  Department,
} from "../../api/types";
import { campDate } from "../../lib/time";

type Day = { key: string; items: MainActivity[] };
export type Slot = {
  activity: MainActivity;
  special?: SpecialActivity;
  start: number;
  end: number;
};

// Rehearsals may share campDay=0 but take place on different Bangkok dates.
export function scheduleDays(list: MainActivity[]): Day[] {
  const days = new Map<string, MainActivity[]>();
  const sorted = list
    .filter(
      (a) =>
        a.status !== "cancelled" &&
        a.campDay != null &&
        a.startsAt &&
        Number.isFinite(Date.parse(a.startsAt)),
    )
    .sort(
      (a, b) =>
        Date.parse(a.startsAt!) - Date.parse(b.startsAt!) ||
        (a.id ?? "").localeCompare(b.id ?? ""),
    );
  for (const a of sorted) {
    const key = campDate(a.startsAt!);
    if (!days.has(key)) days.set(key, []);
    days.get(key)!.push(a);
  }
  return Array.from(days, ([key, items]) => ({ key, items }));
}
export function timeline(
  day: Day | undefined,
  specials: SpecialActivity[],
  mine?: Department[],
): Slot[] {
  if (!day) return [];
  const slots: Slot[] = day.items
    .filter(
      (a) =>
        !mine ||
        mine.some((code) => a.departmentPlans?.[code]) ||
        a.support === "ALL STAFF" ||
        a.responsibleDepartments?.some((d) => mine.includes(d)),
    )
    .map((activity) => ({
      activity,
      start: Date.parse(activity.startsAt!),
      end: activity.endsAt ? Date.parse(activity.endsAt) : NaN,
    }));
  if (!mine)
    for (const s of specials) {
      if (
        !s.openedAt ||
        !s.closesAt ||
        s.status === "draft" ||
        campDate(s.openedAt) !== day.key
      )
        continue;
      slots.push({
        special: s,
        activity: { id: s.id, name: s.title, startsAt: s.openedAt },
        start: Date.parse(s.openedAt),
        end: Date.parse(s.closesAt),
      });
    }
  return slots.sort((a, b) => a.start - b.start);
}
