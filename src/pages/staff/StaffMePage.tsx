import { CircleCheck, Info, LogOut } from "lucide-react";
import { DEPARTMENT_LABEL, DIET_LABEL, PRESENCE_LABEL } from "../../api/types";
import { useMe, useSession } from "../../auth/SessionProvider";
import { Avatar, Button, Card, KeyValues, Note, QrCode } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

/** 2.11 / 3.6 — staff profile with staff code + QR for check-in. Read-only. */
export function StaffMePage() {
  const me = useMe();
  const { logout } = useSession();
  const s = me.staff;
  const p = s?.profile;
  const presence = s?.presence;
  return (
    <Page title="ฉัน">
      <Card pad as="div">
        <div className="hello">
          <Avatar src={me.user?.pictureUrl} name={p?.nickname || me.user?.displayName} size="large" />
          <div>
            <h2>พี่{p?.nickname} · {p?.firstName}</h2>
            <p className="muted" style={{ fontSize: 13 }}>
              {[p?.faculty, p?.academicYear && `ปี ${p.academicYear}`].filter(Boolean).join(" ")} · {(s?.departments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(", ")}{p?.group?.name ? ` · ${p.group.name}` : ""}
            </p>
          </div>
        </div>
      </Card>
      {s?.staffCode && (
        <Card pad as="div">
          <div className="code-card">
            <QrCode value={s.staffCode} label={`QR รหัส ${s.staffCode}`} />
            <div>
              <span className="muted" style={{ fontSize: 12 }}>รหัสประจำตัว staff</span>
              <strong style={{ display: "block" }}>{s.staffCode}</strong>
              <span className="muted" style={{ fontSize: 12 }}>ใช้เช็คชื่อ staff แสดงให้ admin ดูหรือให้สแกน</span>
            </div>
          </div>
        </Card>
      )}
      {presence?.status && (
        <Card pad tone="dark">
          <strong style={{ display: "flex", gap: 8, alignItems: "center" }}><CircleCheck size={18} aria-hidden="true" /> สถานะของฉัน: {PRESENCE_LABEL[presence.status]}</strong>
          <span style={{ fontSize: 12, color: "var(--text-on-dark-muted)" }}>อัปเดตโดย {presence.updatedByName ?? "admin"} · {formatWhen(presence.updatedAt)} · แก้ได้เฉพาะ admin</span>
        </Card>
      )}
      <KeyValues items={[
        ["เบอร์ติดต่อ", p?.phone],
        ["ผู้ติดต่อฉุกเฉิน", [p?.emergencyContactName, p?.emergencyContactPhone].filter(Boolean).join(" · ")],
        ["อาหาร / แพ้", [DIET_LABEL[p?.dietType ?? ""] ?? p?.dietType, p?.foodAllergies && `แพ้${p.foodAllergies}`].filter(Boolean).join(" · ")],
        ["โรคประจำตัว", p?.medicalConditions || "-"],
      ]} />
      <Note icon={<Info size={16} />}>ข้อมูลผิด แจ้ง admin ให้แก้ไข · ไม่มีปุ่มฉุกเฉินสำหรับ staff</Note>
      <Button variant="ghost" icon={<LogOut size={18} />} onClick={() => void logout()}>ออกจากระบบ</Button>
    </Page>
  );
}
