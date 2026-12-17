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
  const { setProfile } = useSession();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<LinkPreview | null>(null);

  const check = useMutation({ mutationFn: (value: string) => endpoints.linkPreview(value), onSuccess: (data, value) => { setCode(value); setPreview(data); } });
  const confirm = useMutation({
    mutationFn: () => endpoints.linkConfirm(code),
    onSuccess: (me) => {
      setProfile(me);
      navigate("/home", { replace: true });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isCompleteCode(code, "N")) check.mutate(code);
  };

  const notFound = errorCode(check.error) === "CODE_NOT_FOUND";

  if (preview) {
    return (
      <main className="app app__main app__main--no-tabs link-page link-preview">
        <BrandMark />
        <div className="link-panel">
          <h1 style={{ font: "600 24px/1.2 var(--font-heading)" }}>ใช่น้องคนนี้ไหม?</h1>
          <Card pad>
            <strong style={{ fontSize: 18 }}>
              {preview.nickname ? `น้อง${preview.nickname} ` : ""}({preview.firstName} {preview.lastName})
            </strong>
            <span className="muted">รหัส {preview.maskedCode} · {preview.school}</span>
            <span className="muted">{preview.groupName}</span>
          </Card>
          <Note icon={<CircleAlert size={16} />}>ยืนยันแล้ว บัญชี LINE นี้จะผูกกับข้อมูลนี้ ถ้าผิดต้องให้ทีมงานแก้</Note>
          {confirm.error && <Alert>{errorMessage(confirm.error)}</Alert>}
          <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>ใช่ ฉันเอง เริ่มใช้งาน</Button>
          <Button variant="secondary" onClick={() => { setPreview(null); confirm.reset(); }}>ไม่ใช่ กรอกใหม่</Button>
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
            ? "ไม่พบรหัสนี้ในระบบ ลองเช็กว่าพิมพ์ครบและถูกต้อง เช่น N001"
            : "กรอกรหัสประจำตัวที่ได้รับตอนสมัครค่าย ระบบจะผูกบัญชี LINE นี้กับข้อมูลของน้อง ทำแค่ครั้งเดียว"}
        </p>
        <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
          <TextInput
            label="รหัสประจำตัวน้อง"
            className="input--code"
            value={code}
            onChange={(e) => { setCode(normalizeCode(e.target.value)); check.reset(); }}
            placeholder="N001"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            error={check.error && !notFound ? errorMessage(check.error) : undefined}
          />
          <Button type="submit" icon={<KeyRound size={18} />} loading={check.isPending} disabled={!isCompleteCode(code, "N")}>
            {notFound ? "ลองอีกครั้ง" : "ตรวจสอบรหัส"}
          </Button>
        </form>
        <p className="muted" style={{ fontSize: 13, textAlign: "center" }}>หารหัสไม่เจอ? ทักแชต LINE ค่าย หรือถามพี่ทีมงาน</p>
      </div>
    </main>
  );
}
