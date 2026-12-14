import { Info, LogOut } from "lucide-react";
import { DIET_LABEL } from "../../api/types";
import { useMe, useSession } from "../../auth/SessionProvider";
import { Avatar, Button, Card, KeyValues, Note, QrCode, SectionTitle } from "../../components/ui";
import { Page } from "../../layouts/Shell";

export function MePage() {
  const me = useMe();
  const { logout } = useSession();
  const p = me.participant;
  const info = p?.info;
  return (
    <Page title="ฉัน">
      <div className="hello">
        <Avatar src={me.user?.pictureUrl} name={p?.nickname || me.user?.displayName} size="large" tone="pink" />
        <div>
          <h2>น้อง{p?.nickname} ({p?.firstName} {p?.lastName})</h2>
          <p className="muted" style={{ fontSize: 13 }}>{p?.group?.name} · {p?.group?.code}</p>
        </div>
      </div>
      {p?.camperCode && (
        <Card pad className="code-card" as="div">
          <div className="code-card">
            <QrCode value={p.camperCode} label={`QR รหัส ${p.camperCode}`} />
            <div>
              <span className="muted" style={{ fontSize: 12 }}>รหัสประจำตัวน้อง</span>
              <strong style={{ display: "block" }}>{p.camperCode}</strong>
              <span className="muted" style={{ fontSize: 12 }}>ใช้เช็คชื่อ แสดงให้พี่ดูหรือให้สแกน</span>
            </div>
          </div>
        </Card>
      )}
      <Note icon={<Info size={16} />}>ข้อมูลผิด? แจ้งพี่กลุ่มหรือทีมจัดค่ายให้แก้ไข</Note>
      <SectionTitle title="ข้อมูลส่วนตัว" />
      <KeyValues items={[["ชื่อเล่น", info?.nickname ?? p?.nickname], ["เบอร์โทร", info?.phone], ["โรงเรียน", [p?.school, p?.grade].filter(Boolean).join(" · ")], ["ศาสนา", info?.religion]]} />
      <SectionTitle title="สุขภาพและอาหาร" />
      <KeyValues items={[["อาหาร", DIET_LABEL[info?.dietType ?? ""] ?? info?.dietType], ["แพ้อาหาร", info?.foodAllergies || "-"], ["โรคประจำตัว", info?.medicalConditions || "-"], ["แพ้ยา", info?.drugAllergies || "-"]]} />
      <SectionTitle title="ผู้ติดต่อฉุกเฉิน" />
      <KeyValues items={[["ผู้ปกครอง", info?.emergencyContactName], ["เบอร์", info?.emergencyContactPhone]]} />
      <Note>ข้อมูลสุขภาพเห็นได้เฉพาะพี่ทีมงานที่ดูแลความปลอดภัย</Note>
      <Button variant="ghost" icon={<LogOut size={18} />} onClick={() => void logout()}>ออกจากระบบ</Button>
    </Page>
  );
}
