import { formatTime } from "../lib/time";
import { ApiError } from "./client";

/** Thai messages for backend error codes (see docs/design/openapi.yaml ErrorEnvelope). */
const MESSAGES: Record<string, string> = {
  EARLIER_PENDING: "กรุณาตรวจหลักฐานที่ส่งก่อนในมิชชั่นนี้ก่อน เพื่อคำนวณโบนัสส่งไว",
  GROUP_IN_USE: "ลบกลุ่มไม่ได้ เพราะยังมีลูกค่าย สมาชิกเดิม ประวัติคะแนน หลักฐาน เช็กชื่อ หรือประกาศที่อ้างถึงกลุ่มนี้",
  UNAUTHENTICATED: "กรุณาเข้าสู่ระบบผ่าน LINE อีกครั้ง",
  FORBIDDEN: "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้",
  READ_ONLY_IMPERSONATION: "กำลังดูในมุมมองของคนอื่น แก้ไขข้อมูลไม่ได้",
  CAMP_CLOSED: "ค่ายปิดแล้ว ระบบไม่เปิดให้ใช้งาน",
  NOT_FOUND: "ไม่พบข้อมูลนี้",
  CODE_NOT_FOUND: "ไม่พบรหัสนี้ในระบบ ลองเช็กว่าพิมพ์ครบและถูกต้อง",
  CODE_ALREADY_LINKED: "รหัสนี้ถูกผูกกับบัญชี LINE อื่นแล้ว ติดต่อทีมงาน",
  ALREADY_LINKED: "บัญชีนี้ผูกกับข้อมูลแล้ว",
  ACTIVITY_CLOSED: "กิจกรรมนี้ปิดรับแล้ว",
  ACTIVITY_NOT_OPEN: "กิจกรรมนี้ยังไม่เปิด",
  GROUP_CHANGED: "กลุ่มเปลี่ยนระหว่างส่ง กรุณาตรวจสอบกลุ่มก่อนส่งใหม่",
  ALREADY_SUBMITTED: "กลุ่มของน้องส่งหลักฐานกิจกรรมนี้แล้ว",
  ROUND_LIMIT: "เปิดรอบครบตามจำนวนที่ตั้งไว้สำหรับวันนี้แล้ว",
  ROUND_ACTIVE: "กรุณาจบรอบปัจจุบันก่อนเปิดรอบใหม่",
  ROUND_CHANGED: "รอบเช็กชื่อเปลี่ยนแล้ว กรุณาตรวจสอบรอบอีกครั้ง",
  ALREADY_CHECKED_IN: "เช็คชื่อรอบนี้ไปแล้ว",
  ALREADY_REVERSED: "รายการนี้ถูกยกเลิกไปแล้ว",
  TOTAL_CHANGED: "คะแนนรวมของกลุ่มเปลี่ยนไประหว่างนี้ กรุณาตรวจคะแนนล่าสุดแล้วยืนยันอีกครั้ง",
  VALIDATION_FAILED: "ข้อมูลไม่ถูกต้อง กรุณาตรวจอีกครั้ง",
  NOTE_REQUIRED: "สถานะนี้ต้องใส่หมายเหตุ",
  SCORES_LOCKED: "ล็อกคะแนนแล้ว เพิ่ม หัก หรือยกเลิกคะแนนไม่ได้",
  TOO_MANY_ATTEMPTS: "ลองรหัสผิดหลายครั้งเกินไป",
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "ALREADY_CHECKED_IN" && error.details?.createdAt) {
      return `${MESSAGES.ALREADY_CHECKED_IN} · ${formatTime(error.details.createdAt)}`;
    }
    if (error.code === "TOO_MANY_ATTEMPTS") {
      const seconds = Number(error.details?.retryAfterSeconds);
      if (seconds > 0) return `${MESSAGES.TOO_MANY_ATTEMPTS} ลองใหม่ในอีก ${Math.ceil(seconds / 60)} นาที`;
    }
    if (MESSAGES[error.code]) return MESSAGES[error.code];
    if (error.status >= 500) return "ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง";
    return error.message || "เกิดข้อผิดพลาด";
  }
  if (error instanceof TypeError) return "เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  return error instanceof Error ? error.message : "เกิดข้อผิดพลาด";
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined;
}
