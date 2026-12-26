// In-memory mock of docs/design/openapi.yaml for local UI work. Sample data only (all names are made up).
//
//   npm run mock                      → http://127.0.0.1:8787  (set VITE_BACKEND_PROXY_TARGET to this)
//   MOCK_ROLE=admin npm run mock      → start as admin (participant | mentor | activity | admin | unlinked)
//   open http://localhost:5173/api/__mock/role/mentor   → switch role at runtime (cookie), then reload /
//
import { createServer } from "node:http";

const MIN = 60_000;
const now = () => new Date();
const iso = (ms) => new Date(ms).toISOString();
const at = (minutesFromNow) => iso(Date.now() + minutesFromNow * MIN);
let seq = 1000;
const nextId = (p) => `${p}-${++seq}`;

// ---------- sample data ----------
const groups = [
  ["g1", "GREEN-02", "กลุ่มดอยสุเทพ", "#237a57"], ["g2", "PINK-01", "กลุ่มดอกรัก", "#d4145a"], ["g3", "GOLD-03", "กลุ่มขมล้านนา", "#b57b10"],
  ["g4", "BLUE-04", "กลุ่มกิเลน", "#37758b"], ["g5", "ORANGE-05", "กลุ่มหงส์ทอง", "#cc5d4c"], ["g6", "PURPLE-06", "กลุ่มช้างเผือก", "#6b4fa0"],
].map(([id, code, name, color]) => ({ id, code, name, color }));
const groupRef = (id) => groups.find((g) => g.id === id);

const NICK = ["ต้นกล้า", "มายด์", "ข้าวหอม", "ภูมิ", "ใบเตย", "ปลื้ม", "ฟ้าใส", "ปัณณ์", "เอิร์น", "ข้าวปั้น", "อาลีฟ", "นูรีน", "แพรวา", "เจได", "ปาล์ม", "มินนี่", "ต้นข้าว", "ไอซ์"];
const participants = NICK.map((nick, i) => ({
  id: `p${i + 1}`, userId: `u-p${i + 1}`, camperCode: "N" + String(i + 1).padStart(3, "0"),
  firstName: `ชื่อ${i + 1}`, lastName: "ตัวอย่าง", nickname: nick, school: ["ยุพราชวิทยาลัย", "ดาราวิทยาลัย", "มงฟอร์ต", "วัฒโนทัยพายัพ"][i % 4], grade: `ม.${4 + (i % 3)}`,
  groupId: groups[i % 6].id, phone: `08${i}-000-0${String(i).padStart(3, "0")}`, emergencyContactName: "ผู้ปกครอง (ตัวอย่าง)", emergencyContactPhone: `09${i}-111-2222`,
  religion: i % 6 === 2 ? "อิสลาม" : "พุทธ", dietType: i % 6 === 2 ? "halal" : i % 7 === 3 ? "vegetarian" : "none",
  foodAllergies: i % 5 === 0 ? "กุ้ง, ปู" : "", medicalConditions: i % 6 === 0 ? "หอบหืด (พกยาพ่น)" : "", drugAllergies: i % 9 === 4 ? "เพนนิซิลลิน" : "",
  lineLinkedAt: i === 1 ? null : at(-3000), pictureUrl: "",
}));
const STAFF = [["ต้น", ["GROUP", "ACTIVITY"], "g1"], ["มิ้นท์", ["GROUP"], "g2"], ["บอส", ["GROUP"], "g3"], ["แพร", ["NURSE"], null], ["ภูมิ", ["GROUP"], "g4"], ["ฝ้าย", ["GROUP"], "g5"], ["โอม", ["WELFARE"], null], ["เจ", ["ORGANIZER"], null], ["ฟาร์", ["ACTIVITY"], null], ["แอดมิน", ["ORGANIZER"], null], ["พิม", ["GROUP"], "g2"], ["เมฆ", ["GROUP"], "g2"]];
const staff = STAFF.map(([nick, departments, groupId], i) => ({
  id: `s${i + 1}`, userId: `u-s${i + 1}`, staffCode: "P" + String(i + 1).padStart(3, "0"), firstName: `พี่${nick}`, lastName: "ตัวอย่าง", nickname: nick,
  faculty: ["วิศวะ", "อักษรฯ", "สถาปัตย์", "พยาบาล", "บัญชี"][i % 5], academicYear: 2 + (i % 3), departments, groupId,
  phone: `089-555-${String(1000 + i)}`, emergencyContactName: "ผู้ปกครอง (ตัวอย่าง)", emergencyContactPhone: `081-222-${String(3000 + i)}`,
  religion: i === 8 ? "อิสลาม" : "พุทธ", dietType: i === 8 ? "halal" : "none", foodAllergies: i === 1 ? "ถั่วลิสง" : "", medicalConditions: "", drugAllergies: "",
  role: nick === "แอดมิน" ? "admin" : "staff", suspended: false, lineLinked: i !== 6,
}));
for (const g of groups) g.mentorId = staff.find((s) => s.groupId === g.id && s.departments.includes("GROUP"))?.id ?? null;

const settings = { campName: "ค่ายแนะแนวการศึกษาจุฬาฯ-เชียงใหม่ ครั้งที่ 26", startsOn: "2026-12-12", endsOn: "2026-12-15", emergencyPhone: "080-000-2626", checkinRoundsPerDay: 2, scoreboardVisible: true, scoresLocked: false, features: { specialActivities: true, emergencyButton: true, friendProfiles: true }, personalDataRetentionDays: 30, closedAt: null, facultyRevealAt: null };

const faculty = new Map(participants.slice(0, 15).map((p, i) => [p.id, { faculty1: ["วิศวกรรมศาสตร์", "บัญชี", "สถาปัตยกรรมศาสตร์", "วิทยาศาสตร์"][i % 4], faculty2: ["แพทยศาสตร์", "เศรษฐศาสตร์", "ศิลปกรรมศาสตร์", "เภสัชศาสตร์"][i % 4], faculty3: ["อักษรศาสตร์", "นิติศาสตร์", "นิเทศศาสตร์", "สหเวชศาสตร์"][i % 4], updatedAt: at(-600) }]));

const day0 = new Date(); day0.setHours(0, 0, 0, 0);
const dayAt = (d, hh, mm = 0) => iso(day0.getTime() + (d - 2) * 86400_000 + (hh * 60 + mm) * MIN);
const activities = [];
for (const d of [1, 2, 3, 4]) {
  for (const [hh, mm, name, loc, depts] of [[7, 0, "เช็คชื่อรอบเช้า + กายบริหาร", "ลานหน้าหอ", ["ORGANIZER"]], [8, 30, "แนะแนวคณะ", "ห้องประชุมใหญ่", ["ACADEMIC"]], [12, 0, "พักกลางวัน", "โรงอาหาร", ["WELFARE"]], [13, 0, "ฐานภูมิปัญญาล้านนา", "ลานกิจกรรม", ["ACTIVITY"]], [16, 0, "กิจกรรมกลุ่มสัมพันธ์", "ประจำกลุ่ม", ["GROUP"]], [19, 0, "ราตรีล้านนา", "ลานกิจกรรม", ["ACTIVITY"]]]) {
    activities.push({ id: nextId("a"), name, campDay: d, startsAt: dayAt(d, hh, mm), endsAt: dayAt(d, hh + 1, mm + 30), location: loc, responsibleDepartments: depts, staffNotes: "", status: "published" });
  }
}

const special = [
  { id: "sa1", title: "ถ่ายรูปกลุ่มกับวิวดอยสุเทพ", details: "ถ่ายรูปสมาชิกกลุ่มให้เห็นครบทุกคน โดยมีวิวดอยสุเทพอยู่ด้านหลัง", points: 30, durationMinutes: 300, evidenceTypes: ["IMAGE", "TEXT"], status: "open", openedAt: at(-120), closesAt: at(180), createdBy: "s1" },
  { id: "sa2", title: "เขียนการ์ดขอบคุณพี่ ๆ ครบทุกคน", details: "เขียนการ์ดขอบคุณพี่ทุกฝ่าย ถ่ายรูปการ์ดทั้งหมด", points: 20, durationMinutes: 720, evidenceTypes: ["IMAGE"], status: "open", openedAt: at(-300), closesAt: at(420), createdBy: "s9" },
  { id: "sa3", title: "สัมภาษณ์คนท้องถิ่นเรื่องล้านนา", details: "สัมภาษณ์คนท้องถิ่น 1 คน สรุป 3 ประโยค", points: 30, durationMinutes: 210, evidenceTypes: ["IMAGE", "TEXT"], status: "draft", openedAt: null, closesAt: null, createdBy: "s1" },
  { id: "sa4", title: "ตามหาของที่ซ่อนในค่าย 5 ชิ้น", details: "หาให้ครบ 5 ชิ้น ถ่ายรูปรวม", points: 50, durationMinutes: 240, evidenceTypes: ["IMAGE"], status: "closed", openedAt: at(-1700), closesAt: at(-1460), createdBy: "s9" },
];
const PIXEL = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#DCE5B0"/><text x="200" y="155" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#505A38">รูปหลักฐาน (ตัวอย่าง)</text></svg>');
const submissions = [
  { id: "sub1", activityId: "sa2", groupId: "g2", by: "p2", text: "การ์ดครบทุกฝ่าย", images: [PIXEL], status: "pending", createdAt: at(-38), rejectReason: null, canResubmit: false },
  { id: "sub2", activityId: "sa1", groupId: "g4", by: "p4", text: "ถ่ายตอนพระอาทิตย์ตก ครบ 18 คน", images: [PIXEL], status: "pending", createdAt: at(-52), rejectReason: null, canResubmit: false },
  { id: "sub3", activityId: "sa4", groupId: "g1", by: "p1", text: "", images: [PIXEL], status: "approved", createdAt: at(-1500), rejectReason: null, canResubmit: false },
  { id: "sub4", activityId: "sa4", groupId: "g2", by: "p8", text: "", images: [PIXEL], status: "rejected", createdAt: at(-1490), rejectReason: "รูปไม่ชัด เห็นสมาชิกไม่ครบ", canResubmit: false },
];
const scores = [
  { id: "e1", groupId: "g1", points: 120, reason: "คะแนนวันแรก", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-2000) },
  { id: "e2", groupId: "g2", points: 110, reason: "คะแนนวันแรก", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-2000) },
  { id: "e3", groupId: "g3", points: 100, reason: "คะแนนวันแรก", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-2000) },
  { id: "e4", groupId: "g4", points: 95, reason: "คะแนนวันแรก", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-2000) },
  { id: "e5", groupId: "g5", points: 90, reason: "คะแนนวันแรก", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-2000) },
  { id: "e6", groupId: "g6", points: 80, reason: "คะแนนวันแรก", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-2000) },
  { id: "e7", groupId: "g1", points: 50, reason: "", source: "submission", activityId: "sa4", reversalOf: null, by: "s10", createdAt: at(-1400) },
  { id: "e8", groupId: "g4", points: -5, reason: "มาสาย", source: "manual", activityId: null, reversalOf: null, by: "s10", createdAt: at(-90) },
];
const presence = new Map();
const setPresence = (type, id, status, note, source = "admin", by = "s10", when = at(-60)) => {
  const key = `${type}:${id}`;
  const list = presence.get(key) ?? [];
  list.unshift({ status, note: note || null, source, by, createdAt: when });
  presence.set(key, list);
};
participants.forEach((p, i) => (i === 17 ? null : setPresence("participant", p.id, "in_camp", null, "checkin", "s10", at(-200 + i))));
setPresence("participant", "p4", "temporarily_out", "ไปห้องพยาบาลกับพี่แพร", "admin", "s10", at(-40));
setPresence("participant", "p5", "left_camp", "ผู้ปกครองมารับ (ไม่สบาย)", "admin", "s10", at(-120));
staff.forEach((s, i) => setPresence("staff", s.id, "in_camp", null, "checkin", "s10", at(-260 + i)));
setPresence("staff", "s1", "temporarily_out", "ไปซื้ออุปกรณ์ที่ตลาด กลับ 12:00", "admin", "s10", at(-30));
let roundsToday = 1;
let round = { id: "r1", campDay: 2, label: "เช้า", startsAt: dayAt(2, 7) };
const checkins = [
  ...participants.slice(0, 14).map((p, i) => ({ id: nextId("c"), roundId: "r1", type: "participant", subjectId: p.id, createdAt: at(-200 + i), cancelledAt: null })),
  ...staff.slice(0, 7).map((s, i) => ({ id: nextId("c"), roundId: "r1", type: "staff", subjectId: s.id, createdAt: at(-260 + i), cancelledAt: null })),
];
const announcements = [
  { id: "n1", title: "คืนนี้ราตรีล้านนา แต่งชุดพื้นเมือง", message: "เริ่ม 19:00 ที่ลานกิจกรรม เตรียมผ้าซิ่น/เสื้อม่อฮ่อมมาด้วยนะ", status: "published", pinned: true, audience: "all", audienceGroupIds: [], audienceDepartments: [], by: "s10", publishedAt: at(-90) },
  { id: "n2", title: "ข้าวเย็นวันนี้ย้ายไปทานที่โรงอาหารกลาง", message: "ทีมสวัสดิการแจ้งเปลี่ยนสถานที่", status: "published", pinned: false, audience: "participants", audienceGroupIds: [], audienceDepartments: [], by: "s7", publishedAt: at(-5) },
  { id: "n3", title: "staff ประชุมสรุปวัน 21:30", message: "ห้องทีมจัดค่าย ทุกฝ่าย", status: "published", pinned: false, audience: "staff", audienceGroupIds: [], audienceDepartments: [], by: "s10", publishedAt: at(-1400) },
];
const audit = [
  { id: "l1", kind: "view", action: "เปิดดูข้อมูลสุขภาพ", actor: "s4", target: "น้องภูมิ", category: "health", createdAt: at(-12) },
  { id: "l2", kind: "view", action: "เปิดดูเบอร์ฉุกเฉิน", actor: "s1", target: "พี่โอม", category: "contact", createdAt: at(-25) },
  { id: "l3", kind: "export", action: "ดาวน์โหลด แพ้ยา/โรคประจำตัว", actor: "s10", target: "", category: "export", createdAt: at(-45) },
  { id: "l4", kind: "change", action: "แก้สถานะ → ออกชั่วคราว", actor: "s10", target: "พี่ต้น", category: null, createdAt: at(-30) },
];
let impersonating = null;

// ---------- view helpers ----------
const staffName = (id) => { const s = staff.find((x) => x.id === id); return s ? `พี่${s.nickname}` : "-"; };
const totalOf = (gid) => scores.filter((e) => e.groupId === gid).reduce((s, e) => s + e.points, 0);
const ranking = () => groups.map((g) => ({ g, total: totalOf(g.id) })).sort((a, b) => b.total - a.total).map((x, i) => ({ ...x, rank: i + 1 }));
const rankOf = (gid) => ranking().find((r) => r.g.id === gid)?.rank;
const latest = (type, id) => presence.get(`${type}:${id}`)?.[0] ?? { status: type === "participant" ? "not_arrived" : "in_camp", createdAt: at(-1000), source: "admin", by: "s10" };
const tagsOf = (x) => {
  const t = [];
  if (x.dietType === "halal") t.push("halal");
  if (x.dietType === "vegetarian") t.push("vegetarian");
  if (/กุ้ง|ปู|ทะเล/.test(x.foodAllergies)) t.push("seafood_allergy");
  if (/ถั่ว/.test(x.foodAllergies)) t.push("nut_allergy");
  if (x.foodAllergies) t.push("food_allergy");
  if (x.medicalConditions) t.push("medical_condition");
  if (x.drugAllergies) t.push("drug_allergy");
  return t;
};
const personRefP = (p) => ({ id: p.id, type: "participant", name: `${p.firstName} ${p.lastName}`, nickname: p.nickname, groupName: groupRef(p.groupId)?.name });
const personRefS = (s) => ({ id: s.id, type: "staff", name: `${s.firstName} ${s.lastName}`, nickname: s.nickname, department: s.departments.map((d) => ({ GROUP: "ฝ่ายกลุ่ม", ACTIVITY: "ฝ่ายกิจกรรม", WELFARE: "ฝ่ายสวัสดิการ", NURSE: "ฝ่ายพยาบาล", ACADEMIC: "ฝ่ายวิชาการ", ORGANIZER: "ทีมจัดค่าย" })[d]).join(", ") });
const info = (x) => ({ firstName: x.firstName, lastName: x.lastName, nickname: x.nickname, phone: x.phone, emergencyContactName: x.emergencyContactName, emergencyContactPhone: x.emergencyContactPhone, religion: x.religion, dietType: x.dietType, foodAllergies: x.foodAllergies, medicalConditions: x.medicalConditions, drugAllergies: x.drugAllergies });
const presenceItem = (type, x) => { const l = latest(type, x.id); return { subject: type === "participant" ? personRefP(x) : personRefS(x), status: l.status, note: l.note, updatedAt: l.createdAt, updatedByName: staffName(l.by), source: l.source }; };
const staffDetail = (s) => ({ ...info(s), id: s.id, faculty: s.faculty, academicYear: s.academicYear, departments: s.departments, group: s.groupId ? groupRef(s.groupId) : null, presence: presenceItem("staff", s), staffCode: s.staffCode });
const participantDetail = (p, admin) => ({ ...info(p), id: p.id, school: p.school, grade: p.grade, group: groupRef(p.groupId), presence: presenceItem("participant", p), ...(admin ? { camperCode: p.camperCode, lineLinkedAt: p.lineLinkedAt, linkedUserId: p.lineLinkedAt ? p.userId : null } : {}) });
const effectiveStatus = (a) => (a.status === "open" && a.closesAt && Date.parse(a.closesAt) <= Date.now() ? "closed" : a.status);
const retiredSpecial = new Map();
const removeSpecial = (id) => {
  const i = special.findIndex(a => a.id === id);
  if (i < 0) fail(404, "NOT_FOUND");
  retiredSpecial.set(id, special.splice(i, 1)[0]);
  for (let j = submissions.length - 1; j >= 0; --j) {
    if (submissions[j].activityId === id && submissions[j].status !== "approved") submissions.splice(j, 1);
  }
};
const speedPreview = (s, points) => {
  if (s.status !== "pending") return s.award ?? {};
  const earlier = submissions.filter(x => x.activityId === s.activityId &&
    (x.createdAt < s.createdAt || (x.createdAt === s.createdAt && x.id < s.id)));
  const rank = 1 + earlier.filter(x => x.status === "approved").length;
  if (rank > 10) return { bonusPoints: 0 };
  if (earlier.some(x => x.status === "pending")) return { waitingForEarlier: true };
  const percent = rank <= 3 ? 10 : rank <= 6 ? 8 : 5;
  return { speedRank: rank, bonusPoints: Math.round(points * percent / 100) };
};
const submissionView = (s) => {
  const a = special.find((x) => x.id === s.activityId) ?? retiredSpecial.get(s.activityId);
  const by = participants.find((p) => p.id === s.by);
  return { ...speedPreview(s, a.points), id: s.id, specialActivity: { id: a.id, title: a.title, points: a.points }, group: groupRef(s.groupId), submittedBy: { id: by?.id, nickname: by?.nickname }, text: s.text || null, imageUrls: s.images, status: s.status, rejectReason: s.rejectReason, canResubmit: s.canResubmit, createdAt: s.createdAt, reviewedAt: null };
};
const specialView = (a, viewerGroupId) => {
  const subs = submissions.filter((s) => s.activityId === a.id && s.status !== "rejected");
  const mine = viewerGroupId ? submissions.filter((s) => s.activityId === a.id && s.groupId === viewerGroupId).at(-1) : undefined;
  return { ...a, status: effectiveStatus(a), canManage: true, createdBy: { id: staff.find(x => x.id === a.createdBy)?.userId, name: staffName(a.createdBy) }, submittedGroups: subs.length, totalGroups: groups.length, mySubmission: mine ? submissionView(mine) : null };
};
const scoreView = (e) => ({ id: e.id, batchId: e.batchId ?? null, group: groupRef(e.groupId), points: e.points, reason: e.reason, source: e.source, activityName: e.activityId ? (activities.find((a) => a.id === e.activityId)?.name ?? special.find((a) => a.id === e.activityId)?.title) : null, reversalOf: e.reversalOf, reversedBy: scores.find((x) => x.reversalOf === e.id)?.id ?? null, createdByName: staffName(e.by), createdAt: e.createdAt });
const roundView = () => {
  if (!round.id) return {};
  const active = checkins.filter((c) => c.roundId === round.id && !c.cancelledAt);
  return { ...round, participants: { checkedIn: active.filter((c) => c.type === "participant").length, total: participants.length }, staff: { checkedIn: active.filter((c) => c.type === "staff").length, total: staff.length } };
};
const revealed = () => settings.facultyRevealAt && Date.parse(settings.facultyRevealAt) <= Date.now();

// ---------- who is calling ----------
function viewer(req) {
  const cookie = /mock_role=(\w+)/.exec(req.headers.cookie ?? "")?.[1];
  const role = cookie || process.env.MOCK_ROLE || "participant";
  if (role === "admin" && impersonating) return { role: impersonating.role, ...impersonating, admin: true };
  if (role === "participant" || role === "unlinked") return { role: "participant", p: participants[0], linked: role !== "unlinked" };
  if (role === "staff") return { role: "staff", s: staff[2] };
  if (role === "mentor") return { role: "staff", s: staff[1] };
  if (role === "activity") return { role: "staff", s: staff[0] };
  return { role: "admin", s: staff[9] };
}
function meOf(v) {
  const base = { features: settings.features, impersonating: v.admin ? { userId: v.p?.userId ?? v.s?.userId, displayName: v.p ? `น้อง${v.p.nickname}` : `พี่${v.s.nickname}`, role: v.role } : null };
  if (v.role === "participant") {
    const p = v.p;
    return { ...base, user: { id: p.userId, displayName: p.nickname, pictureUrl: "", role: "participant" }, linked: v.linked !== false, participant: { id: p.id, camperCode: p.camperCode, firstName: p.firstName, lastName: p.lastName, nickname: p.nickname, school: p.school, grade: p.grade, group: groupRef(p.groupId), info: info(p) }, staff: null };
  }
  const s = v.s;
  return { ...base, user: { id: s.userId, displayName: s.nickname, pictureUrl: "", role: v.role }, linked: true, participant: null, staff: { lineLinkedAt: at(-3000), departments: s.departments, groupId: s.groupId, staffCode: s.staffCode, profile: staffDetail(s), presence: presenceItem("staff", s) } };
}

// ---------- routing ----------
const routes = [];
const on = (method, pattern, handler, status) => routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`), handler, status });
class HttpError extends Error { constructor(status, code, message, details) { super(message); this.status = status; this.code = code; this.details = details; } }
const fail = (status, code, message = code, details) => { throw new HttpError(status, code, message, details); };
const needAdmin = (v) => { if (v.role !== "admin") fail(403, "FORBIDDEN"); };
const needStaff = (v) => { if (v.role === "participant") fail(403, "FORBIDDEN"); };
const q = (url, k) => url.searchParams.get(k) ?? "";
const match = (text, needle) => !needle || text.toLowerCase().includes(needle.toLowerCase());

on("GET", "/__mock/role/:role", ({ params, res }) => { impersonating = null; res.setHeader("Set-Cookie", `mock_role=${params.role}; Path=/`); return { role: params.role }; });
on("POST", "/auth/line", () => ({ expiresAt: at(600) }));
on("POST", "/auth/logout", () => undefined);
on("GET", "/me", ({ v }) => meOf(v));
on("POST", "/link/preview", ({ body }) => {
  const p = participants.find((x) => x.camperCode === body.code);
  if (!p) fail(404, "CODE_NOT_FOUND");
  return { firstName: p.firstName, lastName: p.lastName, nickname: p.nickname, school: `${p.school} ${p.grade}`, groupName: `${groupRef(p.groupId).name} · ${groupRef(p.groupId).code}`, maskedCode: `N**${p.camperCode.slice(-1)}` };
});
on("POST", "/link/confirm", ({ v }) => ({ ...meOf({ ...v, linked: true }) }));

on("GET", "/me/faculty-results", ({ v }) => {
  if (!revealed()) return { status: "pending", revealAt: settings.facultyRevealAt };
  const r = faculty.get(v.p?.id);
  return { status: "revealed", revealedAt: settings.facultyRevealAt, results: r ? { faculty1: r.faculty1, faculty2: r.faculty2, faculty3: r.faculty3 } : null };
});
on("GET", "/groups/me", ({ v }) => {
  const p = v.p ?? participants[0];
  const mentor = staff.find((s) => s.id === groupRef(p.groupId).mentorId);
  return { group: groupRef(p.groupId), totalScore: totalOf(p.groupId), rank: settings.scoreboardVisible ? rankOf(p.groupId) : null,
    mentor: mentor && { userId: mentor.userId, name: `${mentor.firstName} ${mentor.lastName}`, nickname: `พี่${mentor.nickname}`, faculty: mentor.faculty, academicYear: mentor.academicYear, phone: mentor.phone, pictureUrl: "" },
    participantCount: participants.filter(x=>x.groupId===p.groupId).length, members: participants.filter((x) => x.groupId === p.groupId && x.id !== p.id).map((x) => ({ userId: x.userId, firstName: x.firstName, nickname: x.nickname, school: x.school, grade: x.grade, pictureUrl: "" })) };
});
on("GET", "/groups/me/members/:userId", ({ params }) => { const x = participants.find((p) => p.userId === params.userId) ?? fail(404, "NOT_FOUND"); return { userId: x.userId, firstName: x.firstName, nickname: x.nickname, school: x.school, grade: x.grade }; });
on("GET", "/special-activities", ({ v }) => special.filter((a) => v.role !== "participant" || a.status !== "draft").map((a) => specialView(a, v.p?.groupId)));
on("GET", "/special-activities/:id", ({ v, params }) => { const a = special.find((x) => x.id === params.id && (v.role !== "participant" || x.status !== "draft")) ?? fail(404, "NOT_FOUND"); return specialView(a, v.p?.groupId); });
on("POST", "/special-activities/:id/submissions", ({ v, params }) => {
  if (v.admin) fail(403, "READ_ONLY_IMPERSONATION");
  const a = special.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND");
  if (effectiveStatus(a) !== "open") fail(409, "ACTIVITY_CLOSED");
  const prev = submissions.filter((s) => s.activityId === a.id && s.groupId === v.p.groupId).at(-1);
  if (prev && !(prev.status === "rejected" && prev.canResubmit)) fail(409, "ALREADY_SUBMITTED");
  const s = { id: nextId("sub"), activityId: a.id, groupId: v.p.groupId, by: v.p.id, text: "", images: [PIXEL], status: "pending", createdAt: iso(Date.now()), rejectReason: null, canResubmit: false };
  submissions.push(s);
  return submissionView(s);
}, 201);
on("GET", "/scoreboard", ({ v }) => (v.role === "participant" && !settings.scoreboardVisible ? { visible: false, entries: [] } : { visible: true, entries: ranking().map((r) => ({ group: r.g, totalScore: r.total, rank: r.rank })) }));
on("GET", "/announcements", ({ v }) => announcements.filter((a) => a.status === "published" && (a.audience === "all" || (a.audience === "participants" && v.role === "participant") || (a.audience === "staff" && v.role !== "participant"))).sort((a, b) => Number(b.pinned) - Number(a.pinned)).map((a) => ({ ...a, createdByName: staffName(a.by) })));

on("GET", "/staff/home", ({ v }) => {
  needStaff(v);
  const s = v.s;
  const g = s.departments.includes("GROUP") && s.groupId ? s.groupId : null;
  const members = participants.filter((p) => p.groupId === g);
  const nextA = activities.filter((a) => Date.parse(a.startsAt) > Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null;
  return {
    openActivities: settings.features.specialActivities && (g || s.departments.includes("ACTIVITY")) ? special.filter(a => effectiveStatus(a) === "open").map(a => ({
      id: a.id, title: a.title, closesAt: a.closesAt,
      submitted: submissions.some(b => b.groupId === g && b.activityId === a.id && ["pending", "approved"].includes(b.status)),
    })) : [],
    greetingName: `พี่${s.nickname}`,
    myGroup: g && !s.departments.includes("ACTIVITY") ? { group: groupRef(g), memberCount: members.length, rank: rankOf(g), totalScore: totalOf(g), attentionCount: members.filter((p) => tagsOf(p).some((t) => t !== "halal" && t !== "vegetarian")).length } : null,
    special: s.departments.includes("ACTIVITY") ? { open: special.filter((a) => effectiveStatus(a) === "open").length, draft: special.filter((a) => a.status === "draft").length, groupsSubmitted: submissions.filter((x) => x.status !== "rejected").length } : null,
    presenceSummary: { participantsInCamp: participants.filter((p) => latest("participant", p.id).status === "in_camp").length, participantsTotal: participants.length, staffInCamp: staff.filter((x) => latest("staff", x.id).status === "in_camp").length, staffTotal: staff.length },
    nextActivity: nextA,
  };
});
on("GET", "/schedule", ({ v, url }) => { needStaff(v); return activities.filter((a) => a.status === "published" && (!q(url, "day") || a.campDay === Number(q(url, "day")))); });
on("GET", "/staff/my-group/participants", ({ v, url }) => {
  needStaff(v);
  return participants.filter((p) => p.groupId === v.s.groupId && match(`${p.nickname} ${p.firstName}`, q(url, "q")) && (!q(url, "attention") || tagsOf(p).some((t) => t !== "halal" && t !== "vegetarian")))
    .map((p) => ({ id: p.id, type: "participant", name: `${p.firstName} ${p.lastName}`, nickname: p.nickname, groupName: groupRef(p.groupId).name, tags: tagsOf(p) }));
});
on("GET", "/directory", ({ v, url }) => {
  needStaff(v);
  const type = q(url, "type") || "all";
  const tags = q(url, "tags").split(",").filter(Boolean);
  const people = [
    ...(type !== "staff" ? participants.map((p) => ({ x: p, item: { id: p.id, type: "participant", name: `${p.firstName} ${p.lastName}`, nickname: p.nickname, groupName: groupRef(p.groupId).name, departments: [], tags: tagsOf(p) } })) : []),
    ...(type !== "participant" ? staff.map((s) => ({ x: s, item: { id: s.id, type: "staff", name: `${s.firstName} ${s.lastName}`, nickname: s.nickname, groupName: s.groupId ? groupRef(s.groupId).name : null, departments: s.departments, tags: tagsOf(s) } })) : []),
  ].filter(({ x, item }) => (!q(url, "groupId") || x.groupId === q(url, "groupId")) && match(`${item.nickname} ${item.name} ${item.groupName ?? ""}`, q(url, "q")) && (!q(url, "department") || item.departments.includes(q(url, "department"))));
  const counts = {};
  for (const { item } of people) for (const t of item.tags) counts[t] = (counts[t] ?? 0) + 1;
  const items = people.filter(({ item }) => tags.every((t) => item.tags.includes(t))).map(({ item }) => item);
  const meal = (pred) => { const ps = participants.filter(pred).length; const ss = staff.filter(pred).length; return { total: ps + ss, participants: ps, staff: ss }; };
  return { total: people.length, counts, items, mealSummary: type === "all" ? { halal: meal((x) => x.dietType === "halal"), vegetarian: meal((x) => x.dietType === "vegetarian"), foodAllergy: meal((x) => Boolean(x.foodAllergies)), normal: meal((x) => x.dietType === "none") } : null };
});
on("GET", "/directory/participants/:id", ({ v, params }) => { needStaff(v); return participantDetail(participants.find((p) => p.id === params.id) ?? fail(404, "NOT_FOUND"), false); });
on("GET", "/directory/staff/:id", ({ v, params }) => { needStaff(v); return staffDetail(staff.find((s) => s.id === params.id) ?? fail(404, "NOT_FOUND")); });
on("GET", "/presence", ({ v, url }) => {
  needStaff(v);
  const type = q(url, "type") || "participant";
  const base = (type === "participant" ? participants.filter((p) => !q(url, "groupId") || p.groupId === q(url, "groupId")) : staff.filter((s) => !q(url, "department") || s.departments.includes(q(url, "department")))).map((x) => presenceItem(type, x))
    .filter((it) => match(`${it.subject.nickname} ${it.subject.name} ${it.subject.groupName ?? it.subject.department ?? ""}`, q(url, "q")));
  const summary = { in_camp: 0, temporarily_out: 0, left_camp: 0, not_arrived: 0 };
  for (const it of base) summary[it.status]++;
  return { summary, items: base.filter((it) => !q(url, "status") || it.status === q(url, "status")) };
});

const ensureActivity = (v) => { if (v.role !== "admin" && !v.s?.departments.includes("ACTIVITY")) fail(403, "FORBIDDEN"); };
on("GET", "/staff/special-activities", ({ v, url }) => { ensureActivity(v); return special.filter((a) => !q(url, "status") || effectiveStatus(a) === q(url, "status")).map((a) => specialView(a)); });
on("POST", "/staff/special-activities", ({ v, body }) => { ensureActivity(v); const a = { id: nextId("sa"), ...body, status: "draft", openedAt: null, closesAt: null, createdBy: v.s?.id ?? "s10" }; special.unshift(a); return specialView(a); }, 201);
on("DELETE", "/staff/special-activities/:id", ({ v, params }) => {
  ensureActivity(v);
  removeSpecial(params.id);
}, 204);
on("PATCH", "/staff/special-activities/:id", ({ v, params, body }) => { ensureActivity(v); const a = special.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); Object.assign(a, body); return specialView(a); });
on("POST", "/staff/special-activities/:id/open", ({ v, params }) => { ensureActivity(v); const a = special.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); a.status = "open"; a.openedAt = iso(Date.now()); a.closesAt = iso(Date.now() + a.durationMinutes * MIN); return specialView(a); });
on("POST", "/staff/special-activities/:id/close", ({ v, params }) => { ensureActivity(v); const a = special.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); a.status = "closed"; a.closesAt = iso(Date.now()); return specialView(a); });

// ---------- admin ----------
on("GET", "/admin/dashboard", ({ v }) => {
  needAdmin(v);
  const active = new Set(checkins.filter((c) => c.roundId === round.id && !c.cancelledAt && c.type === "participant").map((c) => c.subjectId));
  const missing = groups.map((g) => ({ group: g, count: participants.filter((p) => p.groupId === g.id && !active.has(p.id)).length })).filter((x) => x.count);
  const staffActive = new Set(checkins.filter((c) => c.roundId === round.id && !c.cancelledAt && c.type === "staff").map((c) => c.subjectId));
  const pending = submissions.filter((s) => s.status === "pending");
  return { campDay: round.campDay ?? null, presence: { participantsInCamp: participants.filter((p) => latest("participant", p.id).status === "in_camp").length, participantsTotal: participants.length, staffInCamp: staff.filter((s) => latest("staff", s.id).status === "in_camp").length, staffTotal: staff.length, temporarilyOut: [...participants.map((p) => latest("participant", p.id)), ...staff.map((s) => latest("staff", s.id))].filter((l) => l.status === "temporarily_out").length },
    currentCheckinRound: round.id ? roundView() : null, missingByGroup: round.id ? missing : [], missingStaff: round.id ? staff.filter((s) => !staffActive.has(s.id)).length : 0, pendingSubmissions: pending.length, oldestPendingAt: pending.map((s) => s.createdAt).sort()[0] ?? null,
    currentActivity: activities.find((a) => Date.parse(a.startsAt) <= Date.now() && Date.now() < Date.parse(a.endsAt)) ?? null };
});
on("GET", "/admin/search", ({ v, url }) => {
  needAdmin(v);
  const n = q(url, "q");
  return [
    ...groups.filter((g) => match(`${g.name} ${g.code}`, n)).map((g) => ({ type: "group", id: g.id, title: g.name, subtitle: g.code })),
    ...participants.filter((p) => match(`${p.nickname} ${p.firstName} ${p.camperCode}`, n)).map((p) => ({ type: "participant", id: p.id, title: `น้อง${p.nickname}`, subtitle: groupRef(p.groupId).name })),
    ...staff.filter((s) => match(`${s.nickname} ${s.firstName} ${s.staffCode}`, n)).map((s) => ({ type: "staff", id: s.id, title: `พี่${s.nickname}`, subtitle: personRefS(s).department })),
  ].slice(0, 20);
});
on("GET", "/admin/submissions", ({ v, url }) => { needAdmin(v); return submissions.filter((s) => s.status === (q(url, "status") || "pending")).map(submissionView); });
on("GET", "/admin/submissions/:id", ({ v, params }) => { needAdmin(v); return submissionView(submissions.find((s) => s.id === params.id) ?? fail(404, "NOT_FOUND")); });
on("POST", "/admin/submissions/:id/approve", ({ v, params }) => {
  needAdmin(v); if (settings.scoresLocked) fail(423, "SCORES_LOCKED");
  const s = submissions.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND");
  if (s.status !== "pending") fail(409, "ALREADY_REVIEWED");
  const points = special.find(a => a.id === s.activityId).points;
  const preview = speedPreview(s, points);
  if (preview.waitingForEarlier) fail(409, "EARLIER_PENDING");
  s.award = { ...preview, awardedPoints: points + preview.bonusPoints };
  s.status = "approved";
  scores.push({ id: nextId("e"), groupId: s.groupId, points: s.award.awardedPoints, reason: "", source: "submission", activityId: s.activityId, reversalOf: null, by: "s10", createdAt: iso(Date.now()) });
  return submissionView(s);
});
on("POST", "/admin/submissions/:id/reject", ({ v, params, body }) => { needAdmin(v); const s = submissions.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); if (!body.reason) fail(422, "VALIDATION_FAILED"); s.status = "rejected"; s.rejectReason = body.reason; return submissionView(s); });
on("POST", "/admin/submissions/:id/allow-resubmit", ({ v, params }) => { needAdmin(v); const s = submissions.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); s.canResubmit = true; });
on("POST", "/admin/checkin-rounds", ({ v, body }) => {
  needAdmin(v);
  if (round.id) fail(409, "ROUND_ACTIVE");
  if (roundsToday >= settings.checkinRoundsPerDay) fail(409, "ROUND_LIMIT");
  roundsToday++;
  round = { id: nextId("round"), campDay: body.campDay, label: body.label, startsAt: iso(Date.now()) };
  return roundView();
}, 201);
on("POST", "/admin/checkin-rounds/:id/close", ({ v, params }) => {
  needAdmin(v);
  if (!round.id || params.id !== round.id) fail(409, "ROUND_CHANGED");
  round = {};
}, 204);
on("GET", "/admin/checkin-rounds/current", ({ v }) => { needAdmin(v); return roundView(); });
on("GET", "/admin/checkin-rounds/:id/missing", ({ v, url }) => {
  needAdmin(v);
  const type = q(url, "type") || "participant";
  const active = new Set(checkins.filter((c) => c.roundId === round.id && !c.cancelledAt && c.type === type).map((c) => c.subjectId));
  return type === "staff" ? staff.filter((s) => !active.has(s.id)).map(personRefS) : participants.filter((p) => !active.has(p.id)).map(personRefP);
});
on("GET","/map",()=>({items:[]}));
on("GET","/staff/submissions",({v,url})=>{needStaff(v);return submissions.filter(s=>s.status===(q(url,"status")||"pending")).map(submissionView)});
on("GET","/admin/link-requests",({v})=>{needAdmin(v);return []});
on("GET","/admin/line/status",({v})=>{needAdmin(v);return {connected:true,displayName:"Demo",basicId:"@demo",value:300,totalUsage:1,checkedAt:new Date().toISOString()}});
on("POST","/admin/preview-log/:event/:role",({v})=>{needAdmin(v)});
on("GET","/admin/reports/:type",({v})=>{needAdmin(v);return [{name:"ตัวอย่าง",count:1}]});
on("POST", "/admin/checkins/preview", ({v,body}) => {
  needAdmin(v);
  const p = participants.find(x => x.camperCode === body.code);
  const s = staff.find(x => x.staffCode === body.code);
  return p ? personRefP(p) : s ? personRefS(s) : fail(404,"CODE_NOT_FOUND");
});
on("PATCH", "/admin/announcements/:id", ({v,body,params}) => {
  needAdmin(v);
  const a = announcements.find(a => a.id === params.id) ?? fail(404,"NOT_FOUND");
  return Object.assign(a,body,{publishedAt:body.status==="draft"?null:iso(Date.now())});
});
on("POST", "/admin/checkins", ({ v, body }) => {
  needAdmin(v);
  if (!round.id || (body.roundId && body.roundId !== round.id)) fail(409, "ROUND_CHANGED");
  const p = participants.find((x) => x.camperCode === body.code || x.id === body.participantId);
  const s = staff.find((x) => x.staffCode === body.code || x.id === body.staffId);
  if (!p && !s) fail(404, "CODE_NOT_FOUND");
  const type = p ? "participant" : "staff";
  const id = (p ?? s).id;
  if (checkins.some((c) => c.roundId === round.id && c.type === type && c.subjectId === id && !c.cancelledAt)) fail(409, "ALREADY_CHECKED_IN");
  const c = { id: nextId("c"), roundId: round.id, type, subjectId: id, createdAt: iso(Date.now()), cancelledAt: null };
  checkins.push(c);
  setPresence(type, id, "in_camp", null, "checkin", "s10", c.createdAt);
  return { id: c.id, roundId: c.roundId, subject: p ? personRefP(p) : personRefS(s), createdAt: c.createdAt };
}, 201);
on("DELETE", "/admin/checkins/:id", ({ v, params }) => { needAdmin(v); const c = checkins.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); c.cancelledAt = iso(Date.now()); });
on("POST", "/admin/presence", ({ v, body }) => {
  needAdmin(v);
  if (["temporarily_out", "left_camp"].includes(body.status) && !body.note) fail(422, "NOTE_REQUIRED");
  setPresence(body.subjectType, body.subjectId, body.status, body.note, "admin", "s10", iso(Date.now()));
  const x = (body.subjectType === "participant" ? participants : staff).find((y) => y.id === body.subjectId);
  return presenceItem(body.subjectType, x);
}, 201);
on("GET", "/admin/presence/:type/:id/history", ({ v, params }) => { needAdmin(v); return (presence.get(`${params.type}:${params.id}`) ?? []).map((h) => ({ ...h, createdByName: staffName(h.by) })); });
on("POST", "/admin/score-batches", ({ v, body }) => {
  needAdmin(v); if (settings.scoresLocked) fail(423, "SCORES_LOCKED");
  const batchId = nextId("b");
  const made = body.entries.map((e) => ({ id: nextId("e"), batchId, groupId: e.groupId, points: e.points, reason: body.reason ?? "", source: "manual", activityId: body.activityId ?? null, reversalOf: null, by: "s10", createdAt: iso(Date.now()) }));
  scores.push(...made);
  return made.map(scoreView);
}, 201);
on("GET", "/admin/scores", ({ v, url }) => {
  needAdmin(v);
  const kind = q(url, "kind");
  return scores.filter((e) => (!q(url, "groupId") || e.groupId === q(url, "groupId")))
    .filter((e) => !kind || (kind === "add" && e.points > 0 && e.source !== "reversal") || (kind === "deduct" && e.points < 0 && e.source !== "reversal") || (kind === "reversed" && scores.some((x) => x.reversalOf === e.id)))
    .slice().reverse().map(scoreView);
});
on("POST", "/admin/scores/:id/reverse", ({ v, params }) => {
  needAdmin(v); if (settings.scoresLocked) fail(423, "SCORES_LOCKED");
  const e = scores.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND");
  if (scores.some((x) => x.reversalOf === e.id)) fail(409, "ALREADY_REVERSED");
  const r = { id: nextId("e"), groupId: e.groupId, points: -e.points, reason: "ยกเลิกรายการ", source: "reversal", activityId: e.activityId, reversalOf: e.id, by: "s10", createdAt: iso(Date.now()) };
  scores.push(r);
  return scoreView(r);
}, 201);
on("POST", "/admin/groups/:id/score-adjustments", ({ v, params, body }) => {
  needAdmin(v); if (settings.scoresLocked) fail(423, "SCORES_LOCKED");
  const current = totalOf(params.id);
  if (body.expectedTotal !== current) fail(409, "TOTAL_CHANGED");
  const delta = body.newTotal !== undefined ? body.newTotal - current : body.delta;
  if (!delta || !body.reason) fail(422, "VALIDATION_FAILED");
  const e = { id: nextId("e"), groupId: params.id, points: delta, reason: body.reason, source: "adjustment", activityId: null, reversalOf: null, by: "s10", createdAt: iso(Date.now()) };
  scores.push(e);
  return scoreView(e);
}, 201);
on("GET", "/admin/faculty-results", ({ v, url }) => {
  needAdmin(v);
  const has = q(url, "has") || "all";
  const items = participants.filter((p) => (!q(url, "groupId") || p.groupId === q(url, "groupId")) && match(`${p.nickname} ${p.firstName}`, q(url, "q")))
    .map((p) => ({ participant: personRefP(p), results: faculty.get(p.id) ?? null, updatedAt: faculty.get(p.id)?.updatedAt ?? null }))
    .filter((it) => has === "all" || (has === "with" ? it.results : !it.results));
  return { reveal: { revealAt: settings.facultyRevealAt, revealed: Boolean(revealed()) }, summary: { withResults: faculty.size, missing: participants.length - faculty.size }, items };
});
on("PUT", "/admin/faculty-results/:pid", ({ v, params, body }) => { needAdmin(v);
  if ([body.faculty1, body.faculty2, body.faculty3].some(x => x?.trim())) faculty.set(params.pid, { ...body, updatedAt: iso(Date.now()) });
  else faculty.delete(params.pid); });
on("PUT", "/admin/faculty-reveal", ({ v, body }) => { needAdmin(v); settings.facultyRevealAt = body.revealAt; });
on("POST", "/admin/faculty-reveal/now", ({ v }) => { needAdmin(v); settings.facultyRevealAt = iso(Date.now()); });
on("GET", "/admin/activities", ({ v }) => { needAdmin(v); return activities; });
on("POST", "/admin/activities", ({ v, body }) => { needAdmin(v); const a = { id: nextId("a"), ...body }; activities.push(a); return a; }, 201);
on("PATCH", "/admin/activities/:id", ({ v, params, body }) => { needAdmin(v); const a = activities.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); Object.assign(a, body); return a; });
on("DELETE", "/admin/activities/:id", ({ v, params }) => { needAdmin(v); const i = activities.findIndex((x) => x.id === params.id); if (i >= 0) activities.splice(i, 1); });
on("GET", "/admin/special-activities", ({ v, url }) => { needAdmin(v); return special.filter((a) => !q(url, "status") || effectiveStatus(a) === q(url, "status")).map((a) => specialView(a)); });
on("PATCH", "/admin/special-activities/:id", ({ v, params, body }) => { needAdmin(v); Object.assign(special.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"), body); });
on("DELETE", "/admin/special-activities/:id", ({ v, params }) => { needAdmin(v); removeSpecial(params.id); });
on("POST", "/admin/special-activities/:id/extend", ({ v, params, body }) => { needAdmin(v); const a = special.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); a.closesAt = iso(Date.parse(a.closesAt) + body.minutes * MIN); return specialView(a); });
on("GET", "/admin/announcements", ({ v, url }) => { needAdmin(v); return announcements.filter((a) => (!q(url, "status") || a.status === q(url, "status")) && (!q(url, "pinned") || a.pinned)).map((a) => ({ ...a, createdByName: staffName(a.by) })); });
on("POST", "/admin/announcements", ({ v, body }) => { needAdmin(v); const a = { id: nextId("n"), ...body, by: "s10", publishedAt: body.status === "draft" ? null : iso(Date.now()) }; announcements.unshift(a); return { ...a, createdByName: staffName(a.by) }; }, 201);
const adminGroup = (g) => {
  const mentors = staff.filter(s => s.groupId === g.id && s.departments.includes("GROUP") && !s.suspended)
    .map(s => ({ id: s.id, type: "staff", nickname: s.nickname, name: staffName(s.id), departments: s.departments, groupName: g.name }));
  return { group: g, mentors, mentor: mentors[0] ?? null, participantCount: participants.filter((p) => p.groupId === g.id).length, inCampCount: participants.filter((p) => p.groupId === g.id && latest("participant", p.id).status === "in_camp").length, totalScore: totalOf(g.id), rank: rankOf(g.id) };
};
on("GET", "/admin/groups", ({ v }) => { needAdmin(v); return groups.map(adminGroup); });
on("POST", "/admin/groups", ({ v, body }) => { needAdmin(v); groups.push({ id: nextId("g"), code: body.code, name: body.name, color: body.color ?? "#505A38", mentorId: null }); }, 201);
on("GET", "/admin/groups/:id", ({ v, params }) => { needAdmin(v); const g = groupRef(params.id) ?? fail(404, "NOT_FOUND"); return { ...adminGroup(g), members: participants.filter((p) => p.groupId === g.id).map((p) => ({ id: p.id, type: "participant", name: `${p.firstName} ${p.lastName}`, nickname: p.nickname, groupName: g.name, tags: tagsOf(p) })) }; });
on("DELETE", "/admin/groups/:id", ({ v, params }) => {
  needAdmin(v);
  const i = groups.findIndex(g => g.id === params.id);
  if (i < 0) fail(404, "NOT_FOUND");
  if ([...participants, ...scores, ...submissions].some(p => p.groupId === params.id)) fail(409, "GROUP_IN_USE");
  for (const person of staff) if (person.groupId === params.id) person.groupId = null;
  groups.splice(i, 1);
  return {};
});
on("PATCH", "/admin/groups/:id", ({ v, params, body }) => { needAdmin(v); Object.assign(groupRef(params.id) ?? fail(404, "NOT_FOUND"), body); });
on("PUT", "/admin/groups/:id/mentor", ({ v, params, body }) => { needAdmin(v); const s = staff.find((x) => x.id === body.userId || x.userId === body.userId) ?? fail(404, "NOT_FOUND"); for (const g of groups) if (g.mentorId === s.id) g.mentorId = null; groupRef(params.id).mentorId = s.id; s.groupId = params.id; });
on("POST", "/admin/participants/:id/move", ({ v, params, body }) => { needAdmin(v); (participants.find((p) => p.id === params.id) ?? fail(404, "NOT_FOUND")).groupId = body.groupId; });
on("POST", "/admin/imports/preview", ({ v }) => { needAdmin(v); return { importId: nextId("imp"), type: "participants", total: 108, toCreate: 104, toUpdate: 2, errors: [{ row: 14, field: "emergencyContactPhone", message: "ไม่มีเบอร์ผู้ติดต่อฉุกเฉิน" }, { row: 52, field: "group", message: "ไม่พบกลุ่ม “ดอยสุเทป”" }] }; });
on("POST", "/admin/imports/:id/commit", ({ v }) => { needAdmin(v); return { created: 104, updated: 2, skipped: 2 }; });
on("GET", "/admin/users", ({ v, url }) => {
  needAdmin(v);
  const type = q(url, "type") || "staff";
  const filter = q(url, "filter") || "all";
  const list = type === "staff"
    ? staff.map((s) => ({ id: s.id, name: `พี่${s.nickname} · ${s.firstName}`, role: s.role, departments: s.departments, group: s.groupId ? groupRef(s.groupId) : null, lineLinked: s.lineLinked, lineDisplayName: s.lineLinked ? `${s.nickname}_line` : null, suspended: s.suspended }))
    : participants.map((p) => ({ id: p.lineLinkedAt ? p.userId : p.id, name: `น้อง${p.nickname} · ${p.firstName}`, role: "participant", departments: [], group: groupRef(p.groupId), lineLinked: Boolean(p.lineLinkedAt), lineDisplayName: null, suspended: false }));
  return list.filter((u) => match(u.name, q(url, "q")) && (!q(url, "department") || u.departments.includes(q(url, "department"))) && (filter === "all" || (filter === "admin" && u.role === "admin") || (filter === "unlinked" && !u.lineLinked) || (filter === "suspended" && u.suspended)));
});
on("POST", "/admin/users", ({ v, body }) => { needAdmin(v); staff.push({ id: nextId("s"), userId: nextId("u"), staffCode: "P" + String(staff.length + 1).padStart(3, "0"), ...body, lastName: body.lastName ?? "", groupId: null, role: body.role ?? "staff", suspended: false, lineLinked: false, faculty: "", academicYear: 1, emergencyContactName: "", emergencyContactPhone: "", religion: "", dietType: "none", foodAllergies: "", medicalConditions: "", drugAllergies: "" }); }, 201);
on("PATCH", "/admin/users/:id", ({ v, params, body }) => { needAdmin(v); const s = staff.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); Object.assign(s, body); });
on("POST", "/admin/users/:id/unlink-line", ({ v, params }) => { needAdmin(v); const s = staff.find((x) => x.id === params.id); if (s) s.lineLinked = false; const p = participants.find((x) => x.userId === params.id && x.lineLinkedAt); if (!s && !p) fail(404, "NOT_FOUND"); if (p) p.lineLinkedAt = null; });
on("GET", "/admin/participants/:id", ({ v, params }) => { needAdmin(v); return participantDetail(participants.find((p) => p.id === params.id) ?? fail(404, "NOT_FOUND"), true); });
on("PATCH", "/admin/participants/:id", ({ v, params, body }) => { needAdmin(v); Object.assign(participants.find((p) => p.id === params.id) ?? fail(404, "NOT_FOUND"), body); });
on("POST", "/admin/participants/:id/regenerate-code", ({ v, params }) => { needAdmin(v); const p = participants.find((x) => x.id === params.id) ?? fail(404, "NOT_FOUND"); p.camperCode = "N" + String(Math.max(...participants.map(x => Number(x.camperCode.slice(1)))) + 1).padStart(3, "0"); return { camperCode: p.camperCode }; });
on("GET", "/admin/staff/:id", ({ v, params }) => { needAdmin(v); return staffDetail(staff.find((s) => s.id === params.id) ?? fail(404, "NOT_FOUND")); });
on("PATCH", "/admin/staff/:id", ({ v, params, body }) => { needAdmin(v); Object.assign(staff.find((s) => s.id === params.id) ?? fail(404, "NOT_FOUND"), body); });
on("POST", "/admin/view-as", ({ v, body }) => {
  needAdmin(v);
  const p = participants.find((x) => x.id === body.userId || x.userId === body.userId);
  const s = staff.find((x) => x.id === body.userId || x.userId === body.userId);
  impersonating = p ? { role: "participant", p, linked: true } : { role: "staff", s: s ?? fail(404, "NOT_FOUND") };
  return meOf({ ...impersonating, admin: true });
});
on("DELETE", "/admin/view-as", () => { impersonating = null; });
on("GET", "/admin/audit", ({ v, url }) => { needAdmin(v); return audit.filter((l) => (!q(url, "kind") || l.kind === q(url, "kind")) && (!q(url, "category") || l.category === q(url, "category"))).map((l) => ({ id: l.id, kind: l.kind, action: l.action, actorName: staffName(l.actor), actorRole: "staff", targetName: l.target, category: l.category, createdAt: l.createdAt })); });
on("GET", "/admin/settings", ({ v }) => { needAdmin(v); const { facultyRevealAt: _skip, ...rest } = settings; return rest; });
on("PATCH", "/admin/settings", ({ v, body }) => { needAdmin(v); Object.assign(settings, { ...body, features: { ...settings.features, ...body.features } }); });
on("POST", "/admin/camp/close", ({ v, body }) => { needAdmin(v); if (body.confirm !== "ปิดค่าย26") fail(422, "VALIDATION_FAILED"); settings.closedAt ??= iso(Date.now()); settings.retentionDueAt ??= iso(Date.parse(settings.closedAt) + settings.personalDataRetentionDays * 86400000); });

// ---------- server ----------
async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw || !(req.headers["content-type"] ?? "").includes("json")) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  const send = (status, payload) => res.writeHead(status).end(payload === undefined ? undefined : JSON.stringify(payload));
  const meta = { serverTime: now().toISOString() };
  try {
    const route = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
    if (!route) return send(404, { error: { code: "NOT_FOUND", message: `Mock route not found: ${req.method} ${url.pathname}` }, meta });
    const search = req.headers["x-roster-search"];
    if (search && ["/directory", "/presence", "/staff/my-group/participants"].includes(url.pathname)) {
      let term;
      try { term = decodeURIComponent(search); }
      catch { fail(400, "INVALID_SEARCH"); }
      if (term.includes("\0")) fail(400, "INVALID_SEARCH");
      url.searchParams.set("q", term);
    }
    const v = viewer(req);
    if (v.admin && req.method !== "GET" && !url.pathname.startsWith("/admin/view-as") && !url.pathname.startsWith("/__mock")) fail(403, "READ_ONLY_IMPERSONATION");
    const body = await readBody(req);
    const data = await route.handler({ req, res, url, v, body, params: route.re.exec(url.pathname).groups ?? {} });
    await new Promise((r) => setTimeout(r, 120)); // feel a little like a network
    if (data === undefined && route.status !== 201) return send(204);
    send(route.status ?? 200, { data: data ?? null, meta });
  } catch (error) {
    if (error instanceof HttpError) return send(error.status, { error: { code: error.code, message: error.message, requestId: "mock", details: error.details }, meta });
    console.error(error);
    send(500, { error: { code: "INTERNAL", message: String(error) }, meta });
  }
}).listen(Number(process.env.MOCK_PORT || 8787), "127.0.0.1", () => console.log(`CUCM 26 mock API on http://127.0.0.1:${process.env.MOCK_PORT || 8787} (role: ${process.env.MOCK_ROLE || "participant"})`));
