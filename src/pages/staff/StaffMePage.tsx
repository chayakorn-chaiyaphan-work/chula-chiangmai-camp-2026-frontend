import { MyRoom } from "../../components/MyRoom";
import { CheckinCard } from "../../components/CheckinCard";
import { CircleCheck, Info, LogOut } from "lucide-react";
import { DEPARTMENT_LABEL, DIET_LABEL, PRESENCE_LABEL } from "../../api/types";
import { useMe, useSession } from "../../auth/SessionProvider";
import { Avatar, Button, Card, KeyValues, Note, ProfileHeader } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

/** 2.11 / 3.6 — staff profile with staff code + QR for check-in. Read-only. */
export function StaffMePage() {
  const me = useMe();
  const { logout, profile: sessionProfile } = useSession();
  const s = me.staff;
  const p = s?.profile;
  const presence = s?.presence;
  return (
    <Page title="ฉัน">
      {s?.staffCode && <CheckinCard code={s.staffCode} />}
      <ProfileHeader>
          <Avatar src={me.user?.pictureUrl} name={p?.nickname || me.user?.displayName} size="large" />
          <div>
            <h2>พี่{p?.nickname} · {p?.firstName}</h2>
            <p className="muted" style={{ fontSize: 13 }}>
              {[p?.faculty, p?.academicYear && (p.academicYear === "บัณฑิต" ? "บัณฑิต" : `ปี ${p.academicYear}`), (s?.departments ?? []).map(d => DEPARTMENT_LABEL[d]).join(", "), p?.group?.name].filter(Boolean).join(" · ")}
            </p>
          </div>
        </ProfileHeader>
        <MyRoom />
      {presence?.status && (
        <Card pad tone="dark">
          <strong style={{ display: "flex", gap: 8, alignItems: "center" }}><CircleCheck size={18} aria-hidden="true" /> สถานะของฉัน: {PRESENCE_LABEL[presence.status]}</strong>
          <span style={{ fontSize: 12, color: "var(--text-on-dark-muted)" }}>อัปเดตโดย {presence.updatedByName ?? "admin"} · {formatWhen(presence.updatedAt)} · แก้ได้เฉพาะ admin</span>
        </Card>
      )}
      <KeyValues items={[
        ["วันที่ผูก LINE", s?.lineLinkedAt ? formatWhen(s.lineLinkedAt) : "–"],
        ["เบอร์ติดต่อ", p?.phone],
        ["ผู้ติดต่อฉุกเฉิน", [p?.emergencyContactName, p?.emergencyContactPhone].filter(Boolean).join(" · ")],
        ["อาหาร / แพ้", [DIET_LABEL[p?.dietType ?? ""] ?? p?.dietType, p?.foodAllergies && `แพ้${p.foodAllergies}`].filter(Boolean).join(" · ")],
        ["โรคประจำตัว", p?.medicalConditions || "-"],
      ]} />
      <Note icon={<Info size={16} />}>ข้อมูลผิด แจ้ง admin ให้แก้ไข · ไม่มีปุ่มฉุกเฉินสำหรับ staff</Note>
      <Button variant="ghost" icon={<LogOut size={18} />} onClick={() => sessionProfile?.impersonating ? window.location.replace("/admin/view-as") : void logout()}>{sessionProfile?.impersonating ? "ออกจากตัวอย่าง" : "ออกจากระบบ"}</Button>
    </Page>
  );
}
