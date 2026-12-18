import { expect, it } from "vitest";
import { groupMentors, mentorNames } from "./groupMentors";

it("shows every staff nickname in API order without duplicating the primary mentor", () => {
  const mentors = ["หนึ่ง", "สอง", "สาม"].map((nickname, i) => ({
    id: "staff-" + i, nickname, name: "Staff " + i, type: "staff" as const,
  }));
  const group = { mentors, mentor: mentors[0] };
  expect(mentorNames(group)).toBe("หนึ่ง, สอง, สาม");
  expect(groupMentors(group).map(m => m.id)).toEqual(["staff-0", "staff-1", "staff-2"]);
});

it("uses a full name only if the nickname is missing and respects an empty list", () => {
  const mentor = { id: "staff-0", name: "Staff", nickname: "" };
  expect(mentorNames({ mentor })).toBe("Staff");
  expect(mentorNames({ mentor, mentors: [] })).toBe("ยังไม่มีพี่กลุ่ม");
});
