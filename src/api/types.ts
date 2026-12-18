/**
 * Friendly aliases over the generated OpenAPI types.
 * Regenerate src/api/schema.d.ts with `npm run api:types` after docs/design/openapi.yaml changes.
 */
import type { components } from "./schema";

type S = components["schemas"];

export type StaffRequest = S["StaffRequest"];
export type Department = S["Department"];
export type PresenceStatus = S["PresenceStatus"];
export type SpecialStatus = S["SpecialStatus"];
export type DirectoryTag = S["DirectoryTag"];
export type ImportType = S["ImportType"];
export type User = S["User"];
export type Me = S["Me"];
export type LinkPreview = S["LinkPreview"];
export type GroupRef = S["GroupRef"];
export type PersonRef = S["PersonRef"];
export type FacultyTriple = S["FacultyTriple"];
export type MyFacultyResults = S["MyFacultyResults"];
export type MyGroup = S["MyGroup"];
export type FriendProfile = S["FriendProfile"];
export type SpecialActivity = S["SpecialActivity"];
export type SpecialActivityInput = S["SpecialActivityInput"];
export type Submission = S["Submission"];
export type Scoreboard = S["Scoreboard"];
export type Announcement = S["Announcement"];
export type AnnouncementInput = S["AnnouncementInput"];
export type StaffHome = S["StaffHome"];
export type MainActivity = S["MainActivity"] & { support?: string; targetEnd?: string };
export type MapCategory = "activity" | "camp";
export interface CampImage {
  id: string;
  category: MapCategory;
  title: string;
  location: string;
  description: string;
  staffOnly: boolean;
  sortOrder: number;
  activityIds: string[];
  imageUrl: string;
  updatedAt: string;
}
export type ImportAP = { total: number; skipped: number; applied: boolean; rows: { Name: string; Day: number; Start: string; End: string; OpenEnd: boolean }[] };
export type MainActivityInput = S["MainActivityInput"];
export type DirectoryItem = S["DirectoryItem"];
export type DirectoryList = S["DirectoryList"];
export type PersonalInfo = S["PersonalInfo"];
export type PersonalInfoInput = S["PersonalInfoInput"];
export type ParticipantDetail = S["ParticipantDetail"];
export type StaffDetail = S["StaffDetail"];
export type PresenceItem = S["PresenceItem"];
export type PresenceList = S["PresenceList"];
export type PresenceUpdate = S["PresenceUpdate"];
export type PresenceEvent = S["PresenceEvent"];
export type CheckinRound = S["CheckinRound"];
export type Checkin = S["Checkin"];
export type ScoreBatchInput = S["ScoreBatchInput"];
export type ScoreAdjustmentInput = S["ScoreAdjustmentInput"];
export type ScoreEvent = S["ScoreEvent"];
export type AdminFacultyList = S["AdminFacultyList"];
export type AdminDashboard = S["AdminDashboard"];
export type SearchHit = S["SearchHit"];
export type AdminGroup = S["AdminGroup"];
export type AdminGroupDetail = S["AdminGroupDetail"];
export type ImportPreview = S["ImportPreview"];
export type AdminUser = S["AdminUser"];
export type StaffInput = S["StaffInput"];
export type AuditLog = S["AuditLog"];
export type CampSettings = S["CampSettings"];

export type SubjectType = "participant" | "staff";

export const DEPARTMENT_LABEL: Record<Department, string> = {
  GROUP: "พี่กลุ่ม",
  ACTIVITY: "ฝ่ายกิจกรรม",
  WELFARE: "สวัสดิการ-พัสดุ",
  NURSE: "ฝ่ายพยาบาล",
  ACADEMIC: "ฝ่ายวิชาการ",
  ORGANIZER: "ทีมจัดค่าย",
  REGISTRATION: "ทะเบียน",
  CREATIVE: "Creative",
  RECREATION: "สันทนาการ",
  FUNDRAISING: "หาทุน",
  PR: "PR",
  PRODUCTION: "Production",
  CEREMONY: "พิธีการ",
  VENUE: "สถานที่",
  AV: "แสงเสียง",
  CHAIR: "ประธานค่าย",
  MC: "พิธีกรกลาง",
  SECRETARY: "เลขา",
  TREASURER: "เหรัญญิก",
};

export const PRESENCE_LABEL: Record<PresenceStatus, string> = {
  in_camp: "อยู่ในค่าย",
  temporarily_out: "ออกชั่วคราว",
  left_camp: "ออกจากค่ายแล้ว",
  not_arrived: "ยังไม่มา",
};

export const SPECIAL_STATUS_LABEL: Record<SpecialStatus, string> = {
  draft: "ฉบับร่าง",
  open: "เปิดอยู่",
  closed: "ปิดแล้ว",
};

export const TAG_LABEL: Record<DirectoryTag, string> = {
  halal: "อิสลาม (ฮาลาล)",
  vegetarian: "มังสวิรัติ",
  seafood_allergy: "แพ้กุ้ง/อาหารทะเล",
  nut_allergy: "แพ้ถั่ว",
  food_allergy: "แพ้อาหาร",
  medical_condition: "โรคประจำตัว",
  drug_allergy: "แพ้ยา",
};

export const DIET_LABEL: Record<string, string> = {
  none: "ไม่มีข้อจำกัด",
  halal: "ฮาลาล",
  vegetarian: "มังสวิรัติ",
  jay: "เจ",
};
