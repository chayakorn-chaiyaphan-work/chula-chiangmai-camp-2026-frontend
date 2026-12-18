import type { AdminGroup } from "../api/types";

export function groupMentors<T>(group: { mentors?: T[]; mentor?: T | null }) {
  return group.mentors ?? (group.mentor ? [group.mentor] : []);
}

export function mentorNames(group: AdminGroup) {
  return groupMentors(group).map(m => m.nickname || m.name).filter(Boolean).join(", ") || "ยังไม่มีพี่กลุ่ม";
}
