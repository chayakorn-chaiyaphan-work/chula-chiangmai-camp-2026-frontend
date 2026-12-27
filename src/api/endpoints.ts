import type { CampImage, ImportAP, MapCategory } from "./types";
import { api, apiBaseUrl, apiRequest, qs } from "./client";
import type {
  AdminDashboard, AdminFacultyList, AdminGroup, AdminGroupDetail, AdminUser, Announcement, AnnouncementInput, AuditLog,
  CampSettings, Checkin, CheckinRound, Department, DirectoryList, DirectoryTag, FacultyTriple, FriendProfile, ImportPreview,
  ImportType, LinkPreview, MainActivity, MainActivityInput, Me, MyFacultyResults, MyGroup, ParticipantDetail, PersonalInfoInput,
  PersonRef, PresenceEvent, PresenceItem, PresenceList, PresenceStatus, PresenceUpdate, ScoreAdjustmentInput, ScoreBatchInput,
  Scoreboard, ScoreEvent, SearchHit, SpecialActivity, SpecialActivityInput, SpecialStatus, StaffDetail, StaffHome, StaffInput,
  SubjectType, Submission,
} from "./types";

type Sig = AbortSignal | undefined;

const pathPart = encodeURIComponent;
const read = <T>(path: string) => (signal?: Sig) => api.get<T>(path, signal);
const detail = <T>(path: string) => (id: string, signal?: Sig) => api.get<T>(path + pathPart(id), signal);

// Names stay out of browser history, server URL logs and cache keys at the HTTP layer.
function rosterGet<T>(path: string, { q, ...filters }: DirectoryQuery | PresenceQuery | { q?: string; attention?: boolean }, signal?: Sig) {
  return apiRequest<T>(path + qs(filters), {
    method: "GET",
    signal,
    cache: "no-store",
    headers: q ? { "X-Roster-Search": pathPart(q) } : undefined,
  });
}

export interface DirectoryQuery { type?: "all" | SubjectType; tags?: DirectoryTag[]; groupId?: string; department?: Department; q?: string }
export interface PresenceQuery { type: SubjectType; groupId?: string; department?: Department; status?: PresenceStatus; q?: string }

export const endpoints = {
  // auth
  login: (idToken: string) => api.post<{ expiresAt: string }>("/auth/line", { idToken }),
  logout: () => api.post<void>("/auth/logout"),
  me: read<Me>("/me"),
  linkPreview: (code: string) => api.post<LinkPreview>("/link/preview", { code }),
  linkConfirm: (code: string) => api.post<Me>("/link/confirm", { code }),

  campMap: read<{items: CampImage[]}>("/map"),
  uploadMap: (category: MapCategory, form: FormData, id?: string) => api.post<unknown>(`/admin/map${qs({ category, id })}`, form),
  importAP: (form: FormData, apply: boolean) => api.post<ImportAP>(`/admin/activities/import?apply=${apply}`, form),
  removeMap: (id: string) => api.delete<void>(`/admin/map?id=${pathPart(id)}`),

  // participant
  myFaculty: read<MyFacultyResults>("/me/faculty-results"),
  staffEmergency: read<Pick<MyGroup, "emergencyPhones" | "emergencyNurses">>("/staff/emergency"),
  myGroup: read<MyGroup>("/groups/me"),
  friend: detail<FriendProfile>("/groups/me/members/"),
  specialActivities: read<SpecialActivity[]>("/special-activities"),
  specialActivity: detail<SpecialActivity>("/special-activities/"),
  submitEvidence: (id: string, form: FormData) => api.post<Submission>(`/special-activities/${pathPart(id)}/submissions`, form),
  scoreboard: read<Scoreboard>("/scoreboard"),
  announcements: read<Announcement[]>("/announcements"),

  // staff
  staffHome: read<StaffHome>("/staff/home"),
  schedule: (day?: number, signal?: Sig) => api.get<MainActivity[]>(`/schedule${qs({ day })}`, signal),
  myGroupParticipants: (params: { q?: string; attention?: boolean }, signal?: Sig) =>
    rosterGet<DirectoryList["items"]>("/staff/my-group/participants", params, signal),
  directory: (params: DirectoryQuery, signal?: Sig) => rosterGet<DirectoryList>("/directory", params, signal),
  participantDetail: detail<ParticipantDetail>("/directory/participants/"),
  staffDetail: detail<StaffDetail>("/directory/staff/"),
  presence: (params: PresenceQuery, signal?: Sig) => rosterGet<PresenceList>("/presence", params, signal),

  staffSubmissions: (status: string, signal?: Sig) => api.get<Submission[]>(`/staff/submissions${qs({status})}`, signal),
  staffSubmission: detail<Submission>("/staff/submissions/"),
  // activity staff
  staffSpecial: (status?: SpecialStatus, signal?: Sig) => api.get<SpecialActivity[]>(`/staff/special-activities${qs({ status })}`, signal),
  createSpecial: (input: SpecialActivityInput) => api.post<SpecialActivity>("/staff/special-activities", input),
  deleteSpecial: (id: string) => api.delete<void>(`/staff/special-activities/${pathPart(id)}`),
  updateSpecial: (id: string, input: SpecialActivityInput) => api.patch<SpecialActivity>(`/staff/special-activities/${pathPart(id)}`, input),
  openSpecial: (id: string) => api.post<SpecialActivity>(`/staff/special-activities/${pathPart(id)}/open`),
  closeSpecial: (id: string) => api.post<SpecialActivity>(`/staff/special-activities/${pathPart(id)}/close`),

  admin: {
    dashboard: read<AdminDashboard>("/admin/dashboard"),
    search: (q: string, signal?: Sig) => api.get<SearchHit[]>(`/admin/search${qs({ q })}`, signal),

    submissions: (status: "pending" | "approved" | "rejected", signal?: Sig) => api.get<Submission[]>(`/admin/submissions${qs({ status })}`, signal),
    submission: detail<Submission>("/admin/submissions/"),
    approve: (id: string) => api.post<Submission>(`/admin/submissions/${pathPart(id)}/approve`),
    reject: (id: string, reason: string) => api.post<Submission>(`/admin/submissions/${pathPart(id)}/reject`, { reason }),
    allowResubmit: (id: string) => api.post<void>(`/admin/submissions/${pathPart(id)}/allow-resubmit`),

    openRound: (campDay: number, label: string) => api.post<CheckinRound>("/admin/checkin-rounds", { campDay, label }),
    closeRound: (id: string) => api.post<void>(`/admin/checkin-rounds/${pathPart(id)}/close`),
    currentRound: read<CheckinRound>("/admin/checkin-rounds/current"),
    missing: (roundId: string, type: SubjectType, signal?: Sig) => api.get<PersonRef[]>(`/admin/checkin-rounds/${pathPart(roundId)}/missing${qs({ type })}`, signal),
    previewCheckin: (code: string) => api.post<PersonRef>("/admin/checkins/preview", { code }),
    checkin: (input: { expectedPersonId?: string; code?: string; participantId?: string; staffId?: string; roundId?: string }) => api.post<Checkin>("/admin/checkins", input),
    cancelCheckin: (id: string) => api.delete<void>(`/admin/checkins/${pathPart(id)}`),

    updatePresence: (input: PresenceUpdate) => api.post<PresenceItem>("/admin/presence", input),
    presenceHistory: (type: SubjectType, id: string, signal?: Sig) => api.get<PresenceEvent[]>(`/admin/presence/${type}/${pathPart(id)}/history`, signal),

    scoreBatch: (input: ScoreBatchInput) => api.post<ScoreEvent[]>("/admin/score-batches", input),
    scores: (params: { groupId?: string; kind?: "add" | "deduct" | "reversed" }, signal?: Sig) => api.get<ScoreEvent[]>(`/admin/scores${qs(params)}`, signal),
    reverseScore: (id: string, reason?: string) => api.post<ScoreEvent>(`/admin/scores/${pathPart(id)}/reverse`, { reason }),
    adjustScore: (groupId: string, input: ScoreAdjustmentInput) => api.post<ScoreEvent>(`/admin/groups/${pathPart(groupId)}/score-adjustments`, input),

    faculty: (params: { groupId?: string; has?: "all" | "with" | "missing"; q?: string }, signal?: Sig) => api.get<AdminFacultyList>(`/admin/faculty-results${qs(params)}`, signal),
    setFaculty: (participantId: string, input: FacultyTriple) => api.put<void>(`/admin/faculty-results/${pathPart(participantId)}`, input),
    setFacultyReveal: (revealAt: string | null) => api.put<void>("/admin/faculty-reveal", { revealAt }),
    revealFacultyNow: () => api.post<void>("/admin/faculty-reveal/now"),

    activities: (day?: number, signal?: Sig) => api.get<MainActivity[]>(`/admin/activities${qs({ day })}`, signal),
    createActivity: (input: MainActivityInput) => api.post<MainActivity>("/admin/activities", input),
    updateActivity: (id: string, input: MainActivityInput) => api.patch<MainActivity>(`/admin/activities/${pathPart(id)}`, input),
    deleteActivity: (id: string) => api.delete<void>(`/admin/activities/${pathPart(id)}`),

    special: (params: { status?: SpecialStatus; createdBy?: string }, signal?: Sig) => api.get<SpecialActivity[]>(`/admin/special-activities${qs(params)}`, signal),
    deleteSpecial: (id: string) => api.delete<void>(`/admin/special-activities/${pathPart(id)}`),
    extendSpecial: (id: string, minutes: number) => api.post<SpecialActivity>(`/admin/special-activities/${pathPart(id)}/extend`, { minutes }),

    announcements: (params: { status?: "draft" | "published"; pinned?: boolean }, signal?: Sig) => api.get<Announcement[]>(`/admin/announcements${qs(params)}`, signal),
    lineStatus: read<{connected:boolean;displayName:string;basicId:string;totalUsage:number;value:number|null;checkedAt:string}>("/admin/line/status"),
    updateAnnouncement: (id: string, input: AnnouncementInput) => api.patch<Announcement>(`/admin/announcements/${pathPart(id)}`, input),
    publishAnnouncement: (input: AnnouncementInput) => api.post<Announcement>("/admin/announcements", input),

    groups: read<AdminGroup[]>("/admin/groups"),
    group: detail<AdminGroupDetail>("/admin/groups/"),
    createGroup: (input: { code: string; name: string; color?: string }) => api.post<void>("/admin/groups", input),
    deleteGroup: (id: string) => api.delete<void>(`/admin/groups/${pathPart(id)}`),
    updateGroup: (id: string, input: { name?: string; color?: string }) => api.patch<void>(`/admin/groups/${pathPart(id)}`, input),
    setMentor: (groupId: string, userId: string, replaceId?: string) => api.put<void>(`/admin/groups/${pathPart(groupId)}/mentor`, { userId, replaceId }),
    moveParticipant: (participantId: string, groupId: string) => api.post<void>(`/admin/participants/${pathPart(participantId)}/move`, { groupId }),

    importTemplateUrl: (type: ImportType) => `${apiBaseUrl}/admin/imports/template${qs({ type })}`,
    importPreview: (type: ImportType, file: File) => {
      const form = new FormData();
      form.set("type", type);
      form.set("file", file);
      return api.post<ImportPreview>("/admin/imports/preview", form);
    },
    importCommit: (id: string, generateCodes: boolean) => api.post<{ imported?: number; created?: number; updated?: number; skipped?: number }>(`/admin/imports/${pathPart(id)}/commit`, { generateCodes }),

    users: (params: { type?: SubjectType; department?: Department; filter?: "all" | "admin" | "unlinked" | "suspended"; q?: string }, signal?: Sig) => api.get<AdminUser[]>(`/admin/users${qs(params)}`, signal),
    createStaff: (input: StaffInput) => api.post<void>("/admin/users", input),
    updateUser: (id: string, input: { role?: "staff" | "admin"; departments?: Department[]; groupId?: string | null; suspended?: boolean }) => api.patch<void>(`/admin/users/${pathPart(id)}`, input),
    unlinkLine: (id: string) => api.post<void>(`/admin/users/${pathPart(id)}/unlink-line`),

    participant: detail<ParticipantDetail>("/admin/participants/"),
    updateParticipant: (id: string, input: PersonalInfoInput) => api.patch<void>(`/admin/participants/${pathPart(id)}`, input),
    regenerateCode: (id: string) => api.post<{ camperCode?: string }>(`/admin/participants/${pathPart(id)}/regenerate-code`),
    staff: detail<StaffDetail>("/admin/staff/"),
    updateStaff: (id: string, input: PersonalInfoInput) => api.patch<void>(`/admin/staff/${pathPart(id)}`, input),

    report: (type: string, signal?: Sig) => api.get<Record<string, unknown>[]>(`/admin/reports/${pathPart(type)}?format=json`, signal),
    reportUrl: (type: string, format: "json" | "xlsx") => `${apiBaseUrl}/admin/reports/${type}${qs({ format })}`,
    audit: (params: { cursor?: string; kind?: "view" | "change" | "export" | "auth"; category?: string; q?: string }, signal?: Sig) => api.get<AuditLog[]>(`/admin/audit${qs(params)}`, signal),
    settings: read<CampSettings>("/admin/settings"),
    updateSettings: (input: Partial<CampSettings>) => api.patch<void>("/admin/settings", input),
    closeCamp: (confirm: string) => api.post<void>("/admin/camp/close", { confirm }),
  },
};
