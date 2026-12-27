import type { DirectoryList, PresenceStatus } from "./types";

export const group = { id: "sample-group", code: "G01", name: "กลุ่มตัวอย่าง 1" };
const contact = {
  lastName: "ตัวอย่าง", phone: "0000000000", emergencyContactName: "ผู้ปกครองตัวอย่าง",
  emergencyContactPhone: "0000000001", presence: { status: "in_camp" as const },
};
export const child = {
  ...contact, id: "sample-child", userId: "sample-participant", type: "participant", name: "ต้นน้ำ ตัวอย่าง", firstName: "ต้นน้ำ", nickname: "ต้นกล้า",
  group, groupName: group.name, camperCode: "N000", school: "โรงเรียนตัวอย่าง", grade: "ม.5",
  religion: "อิสลาม", dietType: "halal" as const, foodAllergies: "กุ้ง", medicalConditions: "หอบหืด",
  drugAllergies: "เพนิซิลลิน", tags: ["halal", "food_allergy", "seafood_allergy", "medical_condition", "drug_allergy"],
};
const peer = {
  ...contact, presence: { status: "temporarily_out" as const }, id: "sample-peer", userId: "sample-peer-user", type: "participant", name: "สายฝน ตัวอย่าง", firstName: "สายฝน", nickname: "ฝน",
  group, groupName: group.name, camperCode: "N002", school: "โรงเรียนตัวอย่าง", grade: "ม.4",
  religion: "พุทธ", dietType: "none", tags: [] as string[],
};
export const mentor = {
  ...contact, id: "sample-mentor", type: "staff", name: "ใบตอง ตัวอย่าง", firstName: "ใบตอง", nickname: "ใบไม้",
  departments: ["GROUP"], staffCode: "P000", faculty: "วิทยาศาสตร์", academicYear: 2,
  religion: "พุทธ", dietType: "vegetarian" as const, tags: ["vegetarian"],
};
export const members = [child, peer];
export const friends = members.map(({ userId, firstName, nickname, school, grade }) =>
  ({ userId, firstName, nickname, school, grade }));
export const mentors = [
  mentor,
  ...["พิม", "เมฆ"].map((nickname, i) => ({
    ...mentor, id: "sample-mentor-" + i, nickname, firstName: nickname, name: nickname + " ตัวอย่าง",
    staffCode: "P00" + (i + 1), phone: "000000000" + (i + 1), dietType: "none" as const, tags: [] as string[],
  })),
];
export const myGroup = { emergencyNurses: [{ name: "เอ", label: "ชาย", phone: "0000000006" }, { name: "บี", label: "หญิง", phone: "0000000007" }], emergencyPhones: ["0000000004", "0000000005"], group, participantCount: members.length, members: friends.filter(f => f.userId !== child.userId), mentor, mentors, memberCount: members.length, attentionCount: 1, rank: 1, totalScore: 50 };

const roster = [...members, ...mentors];
type Person = typeof roster[number];

function matchingPeople(params: URLSearchParams) {
  const type = params.get("type");
  const department = params.get("department");
  const groupId = params.get("groupId");
  const query = params.get("q")?.trim().toLowerCase() ?? "";
  return roster.filter(person => {
    if (type && type !== "all" && person.type !== type) return false;
    if (department && !("departments" in person && person.departments.includes(department))) return false;
    if (groupId && groupId !== group.id) return false;
    const affiliation = "departments" in person ? person.departments.join(" ") + " พี่กลุ่ม" : person.groupName;
    return [person.name, person.nickname, affiliation].join(" ").toLowerCase().includes(query);
  });
}

function mealSummary(items: Person[]) {
  const meals: NonNullable<DirectoryList["mealSummary"]> = {};
  for (const person of items) {
    if (person.presence.status !== "in_camp") continue;
    const categories: (keyof typeof meals)[] = [];
    if (person.tags.includes("halal")) categories.push("halal");
    if (person.tags.includes("vegetarian") || person.tags.includes("jay")) categories.push("vegetarian");
    if (person.tags.includes("food_allergy")) categories.push("foodAllergy");
    if (!categories.length) categories.push("normal");
    categories.push("all");
    for (const key of categories) {
      const meal = meals[key] ?? { total: 0, staff: 0, participants: 0 };
      const role = person.type === "staff" ? "staff" : "participants";
      meal.total = (meal.total ?? 0) + 1;
      meal[role] = (meal[role] ?? 0) + 1;
      meals[key] = meal;
    }
  }
  return meals;
}

export function previewDirectory(params: URLSearchParams) {
  const tags = params.getAll("tags").flatMap(t => t.split(",")).filter(Boolean);
  const people = matchingPeople(params);
  const counts: Record<string, number> = {};
  for (const person of people) {
    for (const tag of person.tags) counts[tag] = (counts[tag] ?? 0) + 1;
  }
  const items = people.filter(person => tags.every(tag => person.tags.includes(tag)));
  const all = !params.get("type") || params.get("type") === "all";
  return { items, total: items.length, counts, mealSummary: all ? mealSummary(items) : null };
}

export function previewPresence(params: URLSearchParams) {
  const status = params.get("status");
  const summary: Partial<Record<PresenceStatus, number>> = {};
  const items = matchingPeople(params)
    .filter(person => !status || person.presence.status === status)
    .map(({ id, name, nickname, type, presence }) => {
      summary[presence.status] = (summary[presence.status] ?? 0) + 1;
      return { subject: { id, name, nickname, type, groupName: group.name, department: type === "staff" ? "GROUP" : undefined }, status: presence.status };
    });
  return { items, summary };
}
