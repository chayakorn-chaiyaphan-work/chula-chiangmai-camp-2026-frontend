import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Sparkles } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMe } from "../../auth/SessionProvider";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { SpecialActivity, SpecialActivityInput } from "../../api/types";
import { Alert, Button, Chip, Chips, Field, FieldPair, Note, Skeletons, TextArea, TextInput } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { addMinutesToClock } from "../../lib/time";

type Evidence = "IMAGE" | "TEXT";

/** 3.2 — create / edit a special activity. Admin edits from 4.13 reuse it. */
export function SpecialFormPage({ admin = false }: { admin?: boolean }) {
  const { id } = useParams();
  const me = useMe();
  const editing = Boolean(id);
  const list = useQuery({
    queryKey: [admin ? "admin" : "staff", "special", ""],
    queryFn: ({ signal }) => (admin ? endpoints.admin.special({}, signal) : endpoints.staffSpecial(undefined, signal)),
    enabled: editing,
  });
  const current = list.data?.find((a) => a.id === id);
  if (editing && list.isPending) return <Page title="แก้ไขกิจกรรมพิเศษ" back><Skeletons /></Page>;
  if (editing && !current) return <Page title="แก้ไขกิจกรรมพิเศษ" back><Alert>ไม่พบกิจกรรมนี้</Alert></Page>;
  const canOpen = !current || admin || !!me.impersonating || (!!me.user?.id && current.createdBy?.id === me.user.id);
  if (!canOpen && !current?.canManage) return <Page title="แก้ไขกิจกรรมพิเศษ" back><Alert>ไม่มีสิทธิ์แก้ไขกิจกรรมนี้</Alert></Page>;
  return <SpecialForm key={id ?? "new"} admin={admin} current={current} canOpen={canOpen} />;
}

function SpecialForm({ admin, current, canOpen }: { admin: boolean; current?: SpecialActivity; canOpen: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly("activity");
  const backTo = admin ? "/admin/activities/special" : "/staff/special";
  const [title, setTitle] = useState(current?.title ?? "");
  const [details, setDetails] = useState(current?.details ?? "");
  const [points, setPoints] = useState(String(current?.points ?? ""));
  const [hours, setHours] = useState(String(Math.floor((current?.durationMinutes ?? 180) / 60)));
  const [mins, setMins] = useState(String((current?.durationMinutes ?? 180) % 60));
  const [evidence, setEvidence] = useState<Evidence[]>((current?.evidenceTypes as Evidence[] | undefined) ?? ["IMAGE"]);
  const [touched, setTouched] = useState(false);

  const duration = (Number(hours) || 0) * 60 + (Number(mins) || 0);
  const pointsLocked = !admin && !!current && current.status !== "draft";
  const errors = {
    title: !title.trim() ? "กรอกชื่อกิจกรรม" : "",
    points: pointsLocked ? "" : !(Number(points) > 0) || Number(points) > 1000000 || !Number.isInteger(Number(points)) ? "กรอกคะแนนเป็นจำนวนเต็ม 1 ถึง 1,000,000" : "",
    duration: duration <= 0 ? "ระยะเวลาต้องมากกว่า 0" : Number(mins) >= 60 ? "นาทีต้องน้อยกว่า 60" : "",
    evidence: !evidence.length ? "เลือกอย่างน้อย 1 อย่าง" : "",
  };
  const valid = !Object.values(errors).some(Boolean);
  const input: SpecialActivityInput = { title: title.trim(), details: details.trim(), points: Number(points), durationMinutes: duration, evidenceTypes: evidence };

  const save = useMutation({
    mutationFn: async (openNow: boolean) => {
      const saved = current?.id ? await endpoints.updateSpecial(current.id, input) : await endpoints.createSpecial(input);
      if (openNow && saved.id && saved.status !== "open") await endpoints.openSpecial(saved.id);
      return saved;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [admin ? "admin" : "staff", "special"] });
      await queryClient.invalidateQueries({ queryKey: ["special"] });
      navigate(backTo, { replace: true });
    },
  });

  const submit = (openNow: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (valid && !readOnly && (pointsLocked || Number(points) < 1000 || window.confirm("กำหนดคะแนนสูงถึง " + points + " คะแนนต่อกลุ่ม ยืนยันหรือไม่?"))) save.mutate(openNow);
  };
  const toggleEvidence = (t: Evidence) => setEvidence((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));
  const show = (key: keyof typeof errors) => (touched ? errors[key] : "") || undefined;

  return (
    <Page title={current ? "แก้ไขกิจกรรมพิเศษ" : "สร้างกิจกรรมพิเศษ"} back={backTo}>
      <form onSubmit={submit(false)} style={{ display: "grid", gap: 12 }}>
        <TextInput label="ชื่อกิจกรรม" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} error={show("title")} placeholder="เช่น สัมภาษณ์คนท้องถิ่นเรื่องล้านนา" />
        <TextArea label="รายละเอียด / เงื่อนไข" value={details} maxLength={2000} onChange={(e) => setDetails(e.target.value)} placeholder="น้องต้องทำอะไร ส่งหลักฐานแบบไหน" />
        <TextInput disabled={pointsLocked} label="คะแนนตั้งต้นของมิชชั่น" type="number" inputMode="numeric" min={1} step={1} value={points} onChange={(e) => setPoints(e.target.value)} suffix="คะแนน" error={show("points")} />
        <p className="muted">โบนัสส่งไวสำหรับหลักฐานที่ผ่าน 3 กลุ่มแรก +10% · +5% · +3% ตามลำดับ ปัดเป็นคะแนนเต็ม</p>
        {!admin && <p className="muted">กำหนดคะแนนได้ก่อนเปิดกิจกรรม กลุ่มจะได้รับคะแนนเมื่อ Admin อนุมัติหลักฐาน</p>}
        {pointsLocked && <Note>เปิดกิจกรรมแล้ว แก้ได้เฉพาะชื่อและรายละเอียด</Note>}
        <fieldset disabled={pointsLocked} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "grid", gap: 12 }}>
        <Field label="ปิดรับหลังเปิด" error={show("duration")} hint={duration > 0 ? `ถ้าเปิดตอน 13:00 จะปิดรับเวลา ${addMinutesToClock("13:00", duration)} (ตามเวลาเซิร์ฟเวอร์)` : undefined}>
          <FieldPair>
            <div className="input-wrap"><Clock size={16} aria-hidden="true" /><input className="input" aria-label="ชั่วโมง" type="number" inputMode="numeric" min={0} value={hours} onChange={(e) => setHours(e.target.value)} /><span className="input-suffix">ชั่วโมง</span></div>
            <div className="input-wrap"><input className="input" aria-label="นาที" type="number" inputMode="numeric" min={0} max={59} value={mins} onChange={(e) => setMins(e.target.value)} /><span className="input-suffix">นาที</span></div>
          </FieldPair>
        </Field>
        <Field label="หลักฐานที่ต้องส่ง" error={show("evidence")}>
          <Chips>
            <Chip on={evidence.includes("IMAGE")} onClick={() => toggleEvidence("IMAGE")}>รูปภาพ</Chip>
            <Chip on={evidence.includes("TEXT")} onClick={() => toggleEvidence("TEXT")}>ข้อความ</Chip>
          </Chips>
        </Field>
        </fieldset>
        {current?.status === "open" && <Note>กิจกรรมนี้เปิดอยู่ น้องจะเห็นข้อมูลที่แก้ทันที</Note>}
        {!current?.status || current.status === "draft" ? <Note tone="pink" icon={<Sparkles size={16} />}>บันทึกเป็นฉบับร่างได้ น้องยังไม่เห็นจนกว่าจะกดเปิด</Note> : null}
        {save.error && <Alert>{errorMessage(save.error)}</Alert>}
        <Button type="submit" loading={save.isPending && save.variables === false} disabled={readOnly}>
          {current?.status && current.status !== "draft" ? "บันทึกการแก้ไข" : "บันทึกเก็บไว้ (ยังไม่เปิด)"}
        </Button>
        {canOpen && (!current?.status || current.status === "draft") && (
          <Button variant="secondary" loading={save.isPending && save.variables === true} disabled={readOnly} onClick={() => submit(true)()}>บันทึกและเปิดให้น้องเห็นทันที</Button>
        )}
      </form>
    </Page>
  );
}
