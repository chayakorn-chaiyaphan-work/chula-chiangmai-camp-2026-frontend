import type { MyGroup } from "../api/types";

export function groupMentors(group: MyGroup) {
  return group.mentors ?? (group.mentor ? [group.mentor] : []);
}
