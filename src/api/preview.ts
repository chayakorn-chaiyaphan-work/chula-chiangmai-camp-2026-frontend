import { child, friends, group, members, mentor, mentors, myGroup, previewDirectory, previewPresence } from "./previewPeople";
import type { Me, Department, Announcement, MainActivity, SpecialActivity, CampSettings, Scoreboard, MyFacultyResults, Submission } from "./types";

export const examples = {
  participant: "ลูกค่าย",
  mentor: "พี่กลุ่ม",
  activity: "พี่กิจกรรม",
  staff: "พี่สตาฟ",
};
export type Example = keyof typeof examples;

type Source = {
  settings?: CampSettings;
  facultyStatus?: MyFacultyResults["status"];
  board?: Scoreboard;
  schedule?: MainActivity[];
  special?: SpecialActivity[];
  map?: { items: import("./types").CampImage[] };
  news?: Announcement[];
};

type PreviewSession = {
  role: Example;
  preview: Me;
  source: Pick<Source, "board" | "schedule" | "map" | "news">;
  activities: SpecialActivity[];
  faculty: MyFacultyResults;
  submissions: Submission[];
};

let session: PreviewSession | undefined;

function visibleNews(item: Announcement, participant: boolean, departments: Department[]) {
  if (item.status !== "published") return false;
  if (item.audience === "all") return true;
  if (participant) return item.audience === "participants";
  if (item.audience === "staff") return true;
  return item.audience === "departments" && departments.some(d => item.audienceDepartments?.includes(d));
}

function previewActivities(data: Source, key: Example): SpecialActivity[] {
  const enabled = data.settings?.features?.specialActivities !== false;
  return (data.special ?? [])
    .filter(a => key === "activity" || (enabled && (a.status === "open" || a.status === "closed")))
    .map(a => {
      // Copy only shared fields so author identities and real submissions never enter the preview.
      const { id, title, details, points, durationMinutes, evidenceTypes, status, openedAt, closesAt } = a;
      const shared = { id, title, details, points, durationMinutes, evidenceTypes, status, openedAt, closesAt };
      if (key === "participant") return shared;
      return {
        ...shared,
        submittedGroups: a.submittedGroups,
        totalGroups: a.totalGroups,
        createdBy: { name: "พี่กิจกรรมจำลอง" },
      };
    });
}

export function startExample(key: Example, data: Source = {}): Me {
  const role = key === "participant" ? "participant" : "staff";
  const displayName = examples[key] + "จำลอง";
  const departments: Department[] = [key === "mentor" ? "GROUP" : key === "activity" ? "ACTIVITY" : "WELFARE"];
  const participant = role === "participant";
  const source: Source = {
    map: { items: (data.map?.items ?? []).filter(m => !participant || m.staffOnly === false)
      .map(m => participant ? { ...m, activityIds: [] } : m) },
    board: participant && !data.settings?.scoreboardVisible ? { visible: false, entries: [] } : data.board,
    schedule: participant ? [] : (data.schedule ?? []).filter(a => a.status === "published"),
    news: (data.news ?? [])
      .filter(item => visibleNews(item, participant, departments))
      .map(({ id, title, message, pinned, publishedAt }) => ({ id, title, message, pinned, publishedAt })),
  };
  const preview: Me = {
    linked: true, user: { id: key === "participant" ? child.userId : "sample-" + key, displayName, role },
    impersonating: { displayName, role },
    features: { specialActivities: true, friendProfiles: true, ...data.settings?.features },
    ...(role === "participant" ? { participant: { ...child, info: child } } :
      { staff: { staffCode: "P000", departments, profile: { ...mentor, departments, group: key === "mentor" ? group : undefined } } }),
  };
  const activities = previewActivities(data, key);
  session = {
    role: key,
    preview, source, activities,
    faculty: data.facultyStatus === "revealed"
      ? { status: "revealed", revealedAt: new Date().toISOString(),
          results: { faculty1: "วิศวกรรมศาสตร์", faculty2: "อักษรศาสตร์", faculty3: "นิเทศศาสตร์" } }
      : { status: "pending", revealAt: null },
    submissions: key === "activity" ? sampleSubmissions(activities) : [],
  };
  return preview;
}

function sampleSubmissions(activities: SpecialActivity[]): Submission[] {
  const createdAt = new Date().toISOString();
  const shared = activities.filter(a => a.status !== "draft");
  return (["pending", "approved", "rejected"] as const).map((status, i) => {
    const activity = shared[i];
    return {
      id: "sample-" + status, status, createdAt, group,
      specialActivity: { id: activity?.id ?? "demo-" + i, title: activity?.title ?? "กิจกรรมตัวอย่าง " + (i + 1), points: activity?.points ?? 10 },
      submittedBy: { nickname: child.nickname }, text: "ตัวอย่างหลักฐานการทำกิจกรรมกลุ่ม",
      reviewedAt: status === "pending" ? null : createdAt,
      rejectReason: status === "rejected" ? "กรุณาแนบภาพกิจกรรมให้ชัดเจน" : null,
    };
  });
}

export function logPreview(event: "enter" | "exit", role = session?.role) {
  if (!role) return;
  const base = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
  void fetch(`${base}/admin/preview-log/${event}/${role}`, {method:"POST", credentials:"include", keepalive:true,headers:{"Content-Type":"application/json"},body:"{}"}).catch(() => undefined);
}
export function inPreview() { return Boolean(session); }

// Never fall through to the authenticated client, even for unsupported actions.
function editActivity(state: PreviewSession, route: string, method: string, body?: BodyInit | null) {
  const { preview, activities } = state;
  const match = /^\/staff\/special-activities(?:\/([^/]+)(?:\/(open|close))?)?$/.exec(route);
  if (!match || !preview?.staff?.departments?.includes("ACTIVITY")) throw new Error("ไม่รองรับในโหมดตัวอย่าง");
  const [, id, action] = match;
  const input: Partial<SpecialActivity> = typeof body === "string" ? JSON.parse(body) : {};
  if (!id && method === "POST") {
    const item: SpecialActivity = { ...input, id: crypto.randomUUID(), status: "draft", createdBy: preview.user && { name: preview.user.displayName } };
    state.activities = [item, ...activities];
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
  state.activities = activities.map(a => a === current ? updated : a);
  return updated;
}

export function previewData(path: string, method = "GET", body?: BodyInit | null, headers?: Headers): unknown {
  if (!session) throw new Error("กรุณาเลือกบทบาท");
  const { preview, source, activities } = session;
  const [route, search] = path.split("?");
  const submission = /^\/special-activities\/([^/]+)\/submissions$/.exec(route);
  if (method === "POST" && submission && preview.participant && body instanceof FormData) {
    const activity = activities.find(a => a.id === submission[1]);
    if (activity?.status !== "open" || activity.mySubmission) throw new Error("ไม่สามารถส่งหลักฐานได้");
    const mySubmission = {
      id: crypto.randomUUID(), status: "pending" as const, group, submittedBy: { nickname: child.nickname },
      createdAt: new Date().toISOString(), text: String(body.get("text") ?? ""),
    };
    session.activities = activities.map(a => a === activity ? { ...a, mySubmission } : a);
    return mySubmission;
  }
  if (method !== "GET") return editActivity(session, route, method, body);
  const params = new URLSearchParams(search);
  const term = headers?.get("X-Roster-Search");
  if (term) params.set("q", decodeURIComponent(term));
  switch (route) {
    case "/me": return preview;
    case "/groups/me": return myGroup;
    case "/scoreboard": {
      const board = source.board ?? { visible: !!preview.staff, entries: [] };
      if (!preview.staff) return board;
      return { ...board, entries: [...(board.entries ?? []), { group, rank: myGroup.rank, totalScore: myGroup.totalScore }] };
    }
    case "/me/faculty-results": return session.faculty;
    case "/staff/submissions": return session.submissions.filter(s => !params.get("status") || s.status === params.get("status"));
    case "/staff/home": return {
      openActivities: activities.filter(a => a.status === "open").map(a => ({ id: a.id, title: a.title, closesAt: a.closesAt, submitted: false })),
      greetingName: preview.user?.displayName,
      nextActivity: source.schedule?.find(a => Date.parse(a.startsAt ?? "") > Date.now()),
      myGroup: preview.staff?.departments?.includes("GROUP") ? myGroup : undefined,
      special: preview.staff?.departments?.includes("ACTIVITY") ? {
        open: activities.filter(a => a.status === "open").length,
        draft: activities.filter(a => a.status === "draft").length,
        groupsSubmitted: activities.reduce((n, a) => n + (a.submittedGroups ?? 0), 0),
      } : undefined,
      presenceSummary: { participantsInCamp: members.filter(p => p.presence.status === "in_camp").length, participantsTotal: members.length, staffInCamp: mentors.filter(p => p.presence.status === "in_camp").length, staffTotal: mentors.length },
    };
    case "/directory": return previewDirectory(params);
    case "/staff/my-group/participants": return previewDirectory(params).items.filter(x => x.type === "participant" && (params.get("attention") !== "true" || x.tags.length));
    case "/map": return source.map ?? { items: [] };
    case "/schedule": return preview.participant ? [] : source.schedule?.filter(a => !params.has("day") || a.campDay === Number(params.get("day")));
    case "/special-activities":
    case "/staff/special-activities": return activities.filter(a => !params.get("status") || a.status === params.get("status"));
    case "/presence": return previewPresence(params);
    case "/announcements": return source.news;
    default: {
      const id = route.split("/").pop();
      if (route.startsWith("/staff/submissions/")) {
        const item = session.submissions.find(s => s.id === id);
        if (!item) throw new Error("ไม่พบหลักฐาน");
        return item;
      }
      if (route.startsWith("/special-activities/")) return activities.find(a => a.id === id) ?? null;
      if (route.startsWith("/directory/staff/")) {
        const person = mentors.find(p => p.id === id);
        return person ? { ...person, group } : null;
      }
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
