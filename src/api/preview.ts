import type { Me, Department } from "./types";

export const examples = {
  participant: "ลูกค่าย",
  mentor: "พี่กลุ่ม",
  activity: "พี่กิจกรรม",
  staff: "พี่สตาฟ",
};
export type Example = keyof typeof examples;
let preview: Me | undefined;
const group = { id: "sample-group", code: "G01", name: "กลุ่มตัวอย่าง 1" };
const child = { id: "sample-child", type: "participant", name: "ตัวอย่าง ลูกค่าย", nickname: "ต้นกล้า", group, groupName: group.name, camperCode: "N000" };
const mentor = { id: "sample-mentor", type: "staff", name: "ตัวอย่าง สตาฟ", nickname: "ใบไม้", departments: ["GROUP"], staffCode: "P000" };
const myGroup = { group, members: [child], mentor, memberCount: 1, rank: 1, totalScore: 50 };

export function startExample(key: Example): Me {
  const role = key === "participant" ? "participant" : "staff";
  const displayName = examples[key] + "จำลอง";
  const departments: Department[] = [key === "mentor" ? "GROUP" : key === "activity" ? "ACTIVITY" : "WELFARE"];
  preview = {
    linked: true, user: { id: "sample-" + key, displayName, role },
    impersonating: { displayName, role },
    features: { specialActivities: true, friendProfiles: true, emergencyButton: false },
    ...(role === "participant" ? { participant: { ...child, info: child } } :
      { staff: { staffCode: "P000", departments, profile: { nickname: "ใบไม้", departments, group: key === "mentor" ? group : undefined } } }),
  };
  return preview;
}

export function inPreview() { return Boolean(preview); }

// No network fallback, including for future endpoints and writes.
export function previewData(path: string, method = "GET"): unknown {
  if (!preview || method !== "GET") throw new Error("โหมดตัวอย่างอ่านได้อย่างเดียว");
  const [route, search] = path.split("?");
  const params = new URLSearchParams(search);
  const type = params.get("type");
  const items = [child, mentor].filter(x => (!type || type === "all" || x.type === type) && (x.name + x.nickname).includes(params.get("q") ?? ""));
  switch (route) {
    case "/me": return preview;
    case "/groups/me": return myGroup;
    case "/scoreboard": return { visible: true, entries: [myGroup] };
    case "/me/faculty-results": return { published: false };
    case "/staff/home": return { greetingName: preview.user?.displayName, myGroup: preview.staff?.departments?.includes("GROUP") ? myGroup : undefined };
    case "/directory": return { items, total: items.length };
    case "/staff/my-group/participants": return [child];
    case "/map": return { items: [] };
    case "/presence": return { summary: { not_arrived: items.length }, items: items.map(subject => ({ subject, status: "not_arrived" })) };
    case "/announcements": return [{ id: "sample", title: "ยินดีต้อนรับสู่ค่ายตัวอย่าง", body: "ข้อมูลนี้ใช้สำหรับทดลองดูหน้าจอ", createdAt: new Date().toISOString() }];
    default:
      if (route.startsWith("/directory/staff/")) return { ...mentor, profile: mentor };
      if (route.startsWith("/directory/participants/") || route.startsWith("/groups/me/members/")) return { ...child, info: child };
      return [];
  }
}
