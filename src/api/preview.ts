import type { Me, Department, Announcement, MainActivity, SpecialActivity, CampSettings, Scoreboard } from "./types";

export const examples = {
  participant: "ลูกค่าย",
  mentor: "พี่กลุ่ม",
  activity: "พี่กิจกรรม",
  staff: "พี่สตาฟ",
};
export type Example = keyof typeof examples;
let preview: Me | undefined;
const group = { id: "sample-group", code: "G01", name: "กลุ่มตัวอย่าง 1" };
const contact = {
  lastName: "ตัวอย่าง", phone: "0000000000", emergencyContactName: "ผู้ปกครองตัวอย่าง",
  emergencyContactPhone: "0000000001", presence: { status: "in_camp" as const },
};
const child = {
  ...contact, id: "sample-child", userId: "sample-participant", type: "participant", name: "ต้นน้ำ ตัวอย่าง", firstName: "ต้นน้ำ", nickname: "ต้นกล้า",
  group, groupName: group.name, camperCode: "N000", school: "โรงเรียนตัวอย่าง", grade: "ม.5",
  religion: "อิสลาม", dietType: "halal" as const, foodAllergies: "กุ้ง", medicalConditions: "หอบหืด",
  drugAllergies: "เพนิซิลลิน", tags: ["halal", "food_allergy", "seafood_allergy", "medical_condition", "drug_allergy"],
};
const peer = {
  ...contact, id: "sample-peer", userId: "sample-peer-user", type: "participant", name: "สายฝน ตัวอย่าง", firstName: "สายฝน", nickname: "ฝน",
  group, groupName: group.name, camperCode: "N002", school: "โรงเรียนตัวอย่าง", grade: "ม.4",
  religion: "พุทธ", dietType: "none", tags: [] as string[],
};
const mentor = {
  ...contact, id: "sample-mentor", type: "staff", name: "ใบตอง ตัวอย่าง", firstName: "ใบตอง", nickname: "ใบไม้",
  departments: ["GROUP"], staffCode: "P000", faculty: "วิทยาศาสตร์", academicYear: 2,
  religion: "พุทธ", dietType: "vegetarian" as const, tags: ["vegetarian"],
};
const members = [child, peer];
const friends = members.map(({ userId, firstName, nickname, school, grade }) =>
  ({ userId, firstName, nickname, school, grade }));
const myGroup = { group, members: friends, mentor, memberCount: members.length, attentionCount: 1, rank: 1, totalScore: 50 };
type Source = {
  settings?: CampSettings; board?: Scoreboard; schedule?: MainActivity[]; special?: SpecialActivity[];
  map?: unknown; news?: Announcement[];
};
let source: Source = {};
let activities: SpecialActivity[] = [];

export function startExample(key: Example, data: Source = {}): Me {
  const role = key === "participant" ? "participant" : "staff";
  const displayName = examples[key] + "จำลอง";
  const departments: Department[] = [key === "mentor" ? "GROUP" : key === "activity" ? "ACTIVITY" : "WELFARE"];
  const participant = role === "participant";
  source = {
    map: data.map,
    board: participant && !data.settings?.scoreboardVisible ? { visible: false, entries: [] } : data.board,
    schedule: (data.schedule ?? []).filter(a => a.status === "published").map(a =>
      participant ? { ...a, staffNotes: undefined, responsibleDepartments: undefined } : a),
    news: (data.news ?? []).filter(a => a.status === "published" && (a.audience === "all" ||
      a.audience === (participant ? "participants" : "staff") ||
      (!participant && a.audience === "departments" && a.audienceDepartments?.includes(departments[0]))))
      .map(({ id, title, message, pinned, publishedAt }) => ({ id, title, message, pinned, publishedAt })),
  };
  activities = (data.special ?? []).filter(a => key === "activity" || (data.settings?.features?.specialActivities !== false && (a.status === "open" || a.status === "closed")))
    .map(({ id, title, details, points, durationMinutes, evidenceTypes, status, openedAt, closesAt, submittedGroups, totalGroups }) =>
      ({ id, title, details, points, durationMinutes, evidenceTypes, status, openedAt, closesAt,
        ...(participant ? {} : { submittedGroups, totalGroups, createdBy: { name: "พี่กิจกรรมจำลอง" } }) }));
  preview = {
    linked: true, user: { id: key === "participant" ? child.userId : "sample-" + key, displayName, role },
    impersonating: { displayName, role },
    features: { specialActivities: true, friendProfiles: true, ...data.settings?.features, emergencyButton: false },
    ...(role === "participant" ? { participant: { ...child, info: child } } :
      { staff: { staffCode: "P000", departments, profile: { ...mentor, departments, group: key === "mentor" ? group : undefined } } }),
  };
  return preview;
}

export function inPreview() { return Boolean(preview); }

// Never fall through to the authenticated client, even for unsupported actions.
function editActivity(route: string, method: string, body?: BodyInit | null) {
  const match = /^\/staff\/special-activities(?:\/([^/]+)(?:\/(open|close))?)?$/.exec(route);
  if (!match || !preview?.staff?.departments?.includes("ACTIVITY")) throw new Error("ไม่รองรับในโหมดตัวอย่าง");
  const [, id, action] = match;
  const input = typeof body === "string" ? JSON.parse(body) : {};
  if (!id && method === "POST") {
    const item = { ...input, id: crypto.randomUUID(), status: "draft", createdBy: preview.user && { name: preview.user.displayName } };
    activities = [item, ...activities];
    return item;
  }
  const current = activities.find(a => a.id === id);
  if (!current) throw new Error("ไม่พบกิจกรรม");
  let updated: SpecialActivity;
  if (method === "PATCH" && !action) updated = { ...current, ...input };
  else if (method === "POST" && action) updated = action === "close"
    ? { ...current, status: "closed", closesAt: new Date().toISOString() }
    : { ...current, status: "open", openedAt: new Date().toISOString(),
        closesAt: new Date(Date.now() + (current.durationMinutes ?? 0) * 60000).toISOString() };
  else throw new Error("ไม่รองรับในโหมดตัวอย่าง");
  activities = activities.map(a => a === current ? updated : a);
  return updated;
}

export function previewData(path: string, method = "GET", body?: BodyInit | null): unknown {
  if (!preview) throw new Error("กรุณาเลือกบทบาท");
  const [route, search] = path.split("?");
  const submission = /^\/special-activities\/([^/]+)\/submissions$/.exec(route);
  if (method === "POST" && submission && preview.participant && body instanceof FormData) {
    const activity = activities.find(a => a.id === submission[1]);
    if (activity?.status !== "open" || activity.mySubmission) throw new Error("ไม่สามารถส่งหลักฐานได้");
    const mySubmission = {
      id: crypto.randomUUID(), status: "pending" as const, group, submittedBy: { nickname: child.nickname },
      createdAt: new Date().toISOString(), text: String(body.get("text") ?? ""),
    };
    activities = activities.map(a => a === activity ? { ...a, mySubmission } : a);
    return mySubmission;
  }
  if (method !== "GET") return editActivity(route, method, body);
  const params = new URLSearchParams(search);
  const type = params.get("type");
  const tags = params.getAll("tags").flatMap(t => t.split(",")).filter(Boolean);
  const department = params.get("department");
  const people = [...members, mentor].filter(x =>
    (!type || type === "all" || x.type === type) &&
    (!department || ("departments" in x && x.departments.includes(department))) &&
    (x.name + x.nickname + ("groupName" in x ? x.groupName : "พี่กลุ่ม")).includes(params.get("q")?.trim() ?? ""));
  const items = people.filter(x => tags.every(t => x.tags.includes(t)));
  const counts: Record<string, number> = {};
  for (const x of people) for (const tag of x.tags) counts[tag] = (counts[tag] ?? 0) + 1;
  switch (route) {
    case "/me": return preview;
    case "/groups/me": return myGroup;
    case "/scoreboard": return source.board ?? { visible: false, entries: [] };
    case "/me/faculty-results": return { published: false };
    case "/staff/home": return {
      greetingName: preview.user?.displayName,
      nextActivity: source.schedule?.find(a => Date.parse(a.startsAt ?? "") > Date.now()),
      myGroup: preview.staff?.departments?.includes("GROUP") ? myGroup : undefined,
      special: preview.staff?.departments?.includes("ACTIVITY") ? {
        open: activities.filter(a => a.status === "open").length,
        draft: activities.filter(a => a.status === "draft").length,
        groupsSubmitted: activities.reduce((n, a) => n + (a.submittedGroups ?? 0), 0),
      } : undefined,
      presenceSummary: { participantsInCamp: members.length, participantsTotal: members.length, staffInCamp: 1, staffTotal: 1 },
    };
    case "/directory": return { items, total: people.length, counts };
    case "/staff/my-group/participants": return items.filter(x => x.type === "participant" && (params.get("attention") !== "true" || x.tags.length));
    case "/map": return source.map ?? { items: [] };
    case "/schedule": return source.schedule?.filter(a => !params.has("day") || a.campDay === Number(params.get("day")));
    case "/special-activities":
    case "/staff/special-activities": return activities.filter(a => !params.get("status") || a.status === params.get("status"));
    case "/presence": return { summary: { in_camp: items.length }, items: items.map(subject => ({ subject, status: "in_camp" })) };
    case "/announcements": return source.news;
    default: {
      const id = route.split("/").pop();
      if (route.startsWith("/special-activities/")) return activities.find(a => a.id === id) ?? null;
      if (route === "/directory/staff/" + mentor.id) return { ...mentor, profile: mentor };
      if (route.startsWith("/groups/me/members/")) {
        const friend = friends.find(x => x.userId === id);
        if (!friend || !preview.participant || preview.features?.friendProfiles === false) {
          throw new Error("ไม่พบข้อมูลเพื่อน");
        }
        return friend;
      }
      if (route.startsWith("/directory/participants/")) {
        const person = members.find(x => x.id === id);
        return person ? { ...person, info: person } : null;
      }
      return [];
    }
  }
}
