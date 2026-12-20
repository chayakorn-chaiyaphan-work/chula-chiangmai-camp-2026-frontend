import { useMutation } from "@tanstack/react-query";
import { CircleAlert, KeyRound } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorCode, errorMessage } from "../../api/errors";
import type { LinkPreview } from "../../api/types";
import { useSession } from "../../auth/SessionProvider";
import { isCompleteCode, normalizeCode } from "../../lib/code";
import { Alert, BrandMark, Button, Card, Note, TextInput } from "../../components/ui";



export function LinkPage() {
  const { profile, setProfile } = useSession();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<LinkPreview | null>(null);

  const staff = code.startsWith("P");
  const [editing, setEditing] = useState(false);
  const check = useMutation({ mutationFn: (value: string) => endpoints.linkPreview(value), onSuccess: (data, value) => { setCode(value); setPreview(data); } });
  const confirm = useMutation({
    mutationFn: () => endpoints.linkConfirm(code),
    onSuccess: (me) => {
      setProfile(me);
      setPreview(null);
      setEditing(false);
      if (me.linked) navigate("/home", { replace: true });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isCompleteCode(code)) check.mutate(code);
  };

  const notFound = (code.length >= 4 && !isCompleteCode(code)) || errorCode(check.error) === "CODE_NOT_FOUND";

  if (profile?.pendingStaffCode && !editing) {
    return (
      <main className="app app__main app__main--no-tabs link-page">
        <BrandMark />
        <div className="link-panel" role="status">
          <h1>รอยืนยันบัญชีพี่</h1>
          <p>ส่งคำขอสำหรับ {profile.pendingStaffCode} แล้ว กรุณาแสดงหน้านี้ให้ฝ่ายทะเบียนตรวจสอบตัวตนภายใน 24 ชั่วโมง</p>
          {profile.staffRequestRef && <p>เลขอ้างอิง <strong>{profile.staffRequestRef}</strong></p>}
          <p className="muted">เมื่อทีมงานยืนยันแล้ว ให้กดตรวจสอบสถานะเพื่อเข้าใช้งาน</p>
          <Button onClick={() => window.location.reload()}>ตรวจสอบสถานะ</Button>
          <Button variant="secondary" onClick={() => { setEditing(true); setCode(""); check.reset(); confirm.reset(); }}>กรอกรหัสอื่น</Button>
        </div>
      </main>
    );
  }

  if (preview) {
    return (
      <main className="app app__main app__main--no-tabs link-page link-preview">
        <BrandMark />
        <div className="link-panel">
          <h1 style={{ font: "600 24px/1.2 var(--font-heading)" }}>ใช่ข้อมูลของคุณไหม?</h1>
          <Card pad>
            <strong style={{ fontSize: 18 }}>
              {staff ? `พี่${preview.nickname ?? "สตาฟ"}` : `น้อง${preview.nickname ?? ""} (${preview.firstName} ${preview.lastName})`}
            </strong>
            <span className="muted">รหัส {preview.maskedCode}{preview.school && ` · ${preview.school}`}</span>
            <span className="muted">{preview.groupName}</span>
          </Card>
          <Note icon={<CircleAlert size={16} />}>{staff ? "ฝ่ายทะเบียนจะตรวจสอบตัวตนก่อนเปิดสิทธิ์ให้บัญชี LINE นี้" : "ยืนยันแล้ว บัญชี LINE นี้จะผูกกับข้อมูลนี้ ถ้าผิดต้องให้ทีมงานแก้"}</Note>
          {confirm.error && <Alert>{errorMessage(confirm.error)}</Alert>}
          <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>{staff ? "ส่งคำขอผูกบัญชี" : "ใช่ ฉันเอง เริ่มใช้งาน"}</Button>
          <Button variant="secondary" disabled={confirm.isPending} onClick={() => { setPreview(null); confirm.reset(); }}>ไม่ใช่ กรอกใหม่</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="app app__main app__main--no-tabs link-page">
      <BrandMark />
      <div className="link-panel">
        <h1 style={{ font: "600 24px/1.2 var(--font-heading)", marginTop: 12 }}>{notFound ? "ไม่พบข้อมูลนี้" : "ยืนยันตัวตนครั้งแรก"}</h1>
        <p className="muted">
          {notFound
            ? "ไม่พบรหัสนี้ในระบบ ลองเช็กว่าพิมพ์ครบและถูกต้อง เช่น N001 หรือ P001 ใช้เลข 0 แทนตัว O"
            : "น้องค่ายใช้รหัส N ตามด้วยเลข 3 หลัก ส่วนพี่สตาฟและแอดมินใช้รหัส P ตามด้วยเลข 3 หลัก"}
        </p>
        <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
          <TextInput
            label="รหัสประจำตัว"
            className="input--code"
            value={code}
            onChange={(e) => { setCode(normalizeCode(e.target.value)); check.reset(); }}
            placeholder="N001 หรือ P001"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            error={check.error && !notFound ? errorMessage(check.error) : undefined}
          />
          <Button type="submit" icon={<KeyRound size={18} />} loading={check.isPending} disabled={!isCompleteCode(code)}>
            {notFound ? "ลองอีกครั้ง" : "ตรวจสอบรหัส"}
          </Button>
        </form>
        <p className="muted" style={{ fontSize: 13, textAlign: "center" }}>หารหัสไม่เจอ? <a className="accent-text" href="https://line.me/R/oaMessage/%40944zwqfc/">ทักแชต LINE ค่าย</a> หรือถามพี่ทีมงาน</p>
      </div>
    </main>
  );
}
