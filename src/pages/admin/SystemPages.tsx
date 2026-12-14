import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Clock, Copy, FileSpreadsheet, Navigation, TriangleAlert } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useNavigate } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { CampSettings, SubjectType } from "../../api/types";
import { Alert, Async, Avatar, Button, Card, Chip, Chips, EmptyState, Note, Row, SearchInput, Segmented, Skeletons, TextInput, Toggle } from "../../components/ui";
import { useSession } from "../../auth/SessionProvider";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

const REPORTS = [
  { type: "meals", title: "อาหารต่อมื้อ (ฝ่ายสวัสดิการ)", desc: "นับจากคนที่อยู่ในค่ายตอนนี้ น้อง + staff" },
  { type: "medical", title: "แพ้ยา / โรคประจำตัว (ฝ่ายพยาบาล)", desc: "พร้อมเบอร์ผู้ติดต่อฉุกเฉิน" },
  { type: "scores", title: "คะแนนสรุปรายกลุ่ม", desc: "รวม + แยกตามกิจกรรม + ประวัติการให้ / หัก / ยกเลิก" },
  { type: "roster", title: "รายชื่อลูกค่าย / staff", desc: "ทั้งหมด หรือตามกลุ่ม / ฝ่าย" },
  { type: "checkins", title: "เช็คชื่อและสถานะในค่าย", desc: "ทุกรอบเช็คชื่อ (น้อง + staff) + ประวัติเข้า-ออกค่าย" },
];

/** 4.24 — downloads go straight to the API (cookie auth); the backend logs every export. */
export function ReportsPage() {
  return (
    <Page title="รายงานและส่งออก" back="/admin/manage">
      {REPORTS.map((r) => (
        <Card pad key={r.type}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span className="icon-tile"><FileSpreadsheet size={18} /></span>
            <div style={{ flex: 1 }}><strong>{r.title}</strong><p className="muted" style={{ fontSize: 12 }}>{r.desc}</p></div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <a className="button button--primary button--small" href={endpoints.admin.reportUrl(r.type, "xlsx")}>ดาวน์โหลด Excel</a>
          </div>
        </Card>
      ))}
      <Note icon={<Clock size={16} />}>การส่งออกข้อมูลส่วนตัวถูกบันทึกใน log ว่าใครดาวน์โหลด เมื่อไร</Note>
    </Page>
  );
}

/** 4.25 — read-only impersonation. */
export function ViewAsPage() {
  const { setProfile } = useSession();
  const navigate = useNavigate();
  const [type, setType] = useState<SubjectType>("participant");
  const [q, setQ] = useState("");
  const deferred = useDeferredValue(q);
  const users = useQuery({ queryKey: ["admin", "users", "view-as", type, deferred], queryFn: ({ signal }) => endpoints.admin.users({ type, q: deferred || undefined }, signal) });
  const start = useMutation({
    mutationFn: (userId: string) => endpoints.admin.viewAs(userId),
    onSuccess: (me) => { setProfile(me); navigate(me.impersonating?.role === "participant" ? "/home" : "/staff", { replace: true }); },
  });
  return (
    <Page title="ดูในมุมมองของ role" back="/admin/manage">
      <Note icon={<Navigation size={16} />}>ใช้เช็คว่าแต่ละคนเห็นอะไร · อ่านอย่างเดียว ทำรายการแทนไม่ได้ · ถูกบันทึกใน log</Note>
      <Segmented label="role" value={type} onChange={setType} options={[{ value: "participant", label: "ลูกค่าย" }, { value: "staff", label: "พี่กลุ่ม / พี่กิจกรรม" }]} />
      <SearchInput value={q} onChange={setQ} placeholder="ค้นหาชื่อ" />
      {start.error && <Alert>{errorMessage(start.error)}</Alert>}
      <Async query={users}>
        {(list) => list.length ? (
          <div className="card list">
            {list.slice(0, 50).map((u) => <Row key={u.id} lead={<Avatar name={u.name} size="small" />} title={u.name} sub={[u.group?.name, ...(u.departments ?? [])].filter(Boolean).join(" · ")} onClick={() => u.id && start.mutate(u.id)} />)}
          </div>
        ) : <EmptyState title="ไม่พบผู้ใช้" />}
      </Async>
      <div className="viewas-bar" style={{ position: "static", borderRadius: 12 }}><span>ตัวอย่างแถบ: กำลังดูแบบ น้องต้นกล้า (อ่านอย่างเดียว)</span><button type="button" disabled>ออก</button></div>
    </Page>
  );
}

/** 4.26 */
export function AuditPage() {
  const [kind, setKind] = useState<"view" | "change">("view");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const deferred = useDeferredValue(q);
  const query = useQuery({ queryKey: ["admin", "audit", kind, category, deferred], queryFn: ({ signal }) => endpoints.admin.audit({ kind: category === "export" ? "export" : kind, category: category && category !== "export" ? category : undefined, q: deferred || undefined }, signal) });
  return (
    <Page title="บันทึก (log)" back="/admin/manage">
      <Segmented label="ประเภท log" value={kind} onChange={(v) => { setKind(v); setCategory(""); }} options={[{ value: "view", label: "เข้าดูข้อมูล" }, { value: "change", label: "การแก้ไข" }]} />
      {kind === "view" && <Chips>{([["", "ทั้งหมด"], ["health", "สุขภาพ"], ["contact", "เบอร์ติดต่อ"], ["export", "ส่งออก"]] as const).map(([k, l]) => <Chip key={k} on={category === k} onClick={() => setCategory(k)}>{l}</Chip>)}</Chips>}
      <SearchInput value={q} onChange={setQ} placeholder="ค้นหาชื่อคนดู หรือคนที่ถูกดู" />
      <Async query={query}>
        {(list) => list.length ? (
          <div className="card list">
            {list.map((l) => <Row key={l.id} lead={<span className="icon-tile"><Clock size={16} /></span>} title={`${l.actorName} · ${l.action}${l.targetName ? ` · ${l.targetName}` : ""}`} sub={`${l.actorRole ?? ""}${l.impersonatingName ? ` (ดูแทน ${l.impersonatingName})` : ""} · ${formatWhen(l.createdAt)}`} />)}
          </div>
        ) : <EmptyState title="ยังไม่มีบันทึก" />}
      </Async>
      <Note>แก้หรือลบ log ไม่ได้</Note>
    </Page>
  );
}

/** 4.27 */
export function SettingsPage() {
  const query = useQuery({ queryKey: ["admin", "settings"], queryFn: ({ signal }) => endpoints.admin.settings(signal) });
  return (
    <Page title="ตั้งค่าค่าย" back="/admin/manage">
      {query.isPending ? <Skeletons /> : query.error || !query.data ? <Alert>{errorMessage(query.error)}</Alert> : <SettingsForm initial={query.data} />}
    </Page>
  );
}

function SettingsForm({ initial }: { initial: CampSettings }) {
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const [s, setS] = useState<CampSettings>(initial);
  const f = s.features ?? {};
  const save = useMutation({ mutationFn: () => endpoints.admin.updateSettings({ campName: s.campName, startsOn: s.startsOn, endsOn: s.endsOn, emergencyPhone: s.emergencyPhone, checkinRoundsPerDay: s.checkinRoundsPerDay, features: s.features, personalDataRetentionDays: s.personalDataRetentionDays }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }) });
  const feature = (k: keyof NonNullable<CampSettings["features"]>, label: string) => (
    <Row title={label} trail={<Toggle label={label} checked={f[k] !== false} disabled={readOnly} onChange={(v) => setS({ ...s, features: { ...f, [k]: v } })} />} />
  );
  return (
    <>
      <TextInput label="ชื่อค่าย" value={s.campName ?? ""} onChange={(e) => setS({ ...s, campName: e.target.value })} />
      <div className="field-pair">
        <TextInput label="เริ่มค่าย" type="date" value={s.startsOn ?? ""} onChange={(e) => setS({ ...s, startsOn: e.target.value })} />
        <TextInput label="จบค่าย" type="date" value={s.endsOn ?? ""} onChange={(e) => setS({ ...s, endsOn: e.target.value })} />
      </div>
      <TextInput label="เบอร์ฉุกเฉินของค่าย" type="tel" value={s.emergencyPhone ?? ""} onChange={(e) => setS({ ...s, emergencyPhone: e.target.value })} />
      <TextInput label="รอบเช็คชื่อต่อวัน" type="number" min={1} value={String(s.checkinRoundsPerDay ?? "")} onChange={(e) => setS({ ...s, checkinRoundsPerDay: Number(e.target.value) || undefined })} suffix="รอบ" />
      <p className="group-label">เปิด / ปิดฟีเจอร์</p>
      <div className="card list">
        <Row title="หน้าอันดับให้น้องเห็น" trail={<Toggle label="หน้าอันดับให้น้องเห็น" checked={Boolean(s.scoreboardVisible)} disabled={readOnly} onChange={(v) => setS({ ...s, scoreboardVisible: v })} />} />
        {feature("specialActivities", "กิจกรรมพิเศษ")}
        {feature("emergencyButton", "ปุ่มฉุกเฉินของลูกค่าย")}
        {feature("friendProfiles", "น้องดูข้อมูลเพื่อนในกลุ่มได้")}
      </div>
      <Note>แก้ชื่อกลุ่มได้ที่ จัดการ › คนและกลุ่ม</Note>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      {save.isSuccess && <Alert ok>บันทึกแล้ว</Alert>}
      <Button loading={save.isPending} disabled={readOnly} onClick={() => save.mutate()}>บันทึกการตั้งค่า</Button>
    </>
  );
}

const CONFIRM_TEXT = "ปิดค่าย26";

/** 4.28 */
export function CloseCampPage() {
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const settings = useQuery({ queryKey: ["admin", "settings"], queryFn: ({ signal }) => endpoints.admin.settings(signal) });
  const [typed, setTyped] = useState("");
  const [days, setDays] = useState("");
  const close = useMutation({ mutationFn: () => endpoints.admin.closeCamp(typed), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }) });
  const retention = useMutation({ mutationFn: () => endpoints.admin.updateSettings({ personalDataRetentionDays: Number(days) }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }) });
  const s = settings.data;
  const copy = () => navigator.clipboard?.writeText(CONFIRM_TEXT).catch(() => undefined);
  return (
    <Page title="ปิดค่าย" back="/admin/manage">
      <Note tone="danger" icon={<TriangleAlert size={16} />}>การปิดค่ายย้อนกลับไม่ได้ · ลูกค่ายและ staff จะเข้าแอปไม่ได้</Note>
      {s?.closedAt && <Alert ok>ปิดค่ายแล้วเมื่อ {formatWhen(s.closedAt)}</Alert>}
      <p className="group-label">ก่อนปิดค่าย</p>
      <div className="card list">
        <Row lead={<CircleCheck size={18} className={s?.scoresLocked ? "accent-text" : "muted"} />} title="ล็อกคะแนนและประกาศผล" sub={s?.scoresLocked ? "ล็อกแล้ว" : "ยังไม่ได้ล็อก"} to="/admin/scores/history" />
        <Row lead={<CircleCheck size={18} className="muted" />} title="ส่งออกรายงานเก็บไว้" sub="คะแนน · รายชื่อ · เช็คชื่อ" to="/admin/reports" />
        <Row lead={<CircleCheck size={18} className="muted" />} title="แจ้งทุกคนว่าแอปจะปิด" sub="เขียนประกาศ" to="/admin/announcements/new" />
      </div>
      <p className="group-label">ข้อมูลส่วนตัว (PDPA)</p>
      <TextInput label="ลบเบอร์ ผู้ติดต่อฉุกเฉิน และข้อมูลสุขภาพ อัตโนมัติหลังจบค่าย" type="number" min={1} suffix="วัน" value={days || String(s?.personalDataRetentionDays ?? "")} onChange={(e) => setDays(e.target.value)} />
      {days && <Button variant="secondary" loading={retention.isPending} disabled={readOnly || !(Number(days) > 0)} onClick={() => retention.mutate()}>บันทึกระยะเวลาเก็บข้อมูล</Button>}
      <TextInput label={<>พิมพ์ “{CONFIRM_TEXT}” เพื่อยืนยัน <button type="button" className="pill" onClick={copy} aria-label="คัดลอกข้อความยืนยัน"><Copy size={12} /></button></>} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      {close.error && <Alert>{errorMessage(close.error)}</Alert>}
      <Button variant="danger" loading={close.isPending} disabled={typed !== CONFIRM_TEXT || readOnly || Boolean(s?.closedAt)} onClick={() => close.mutate()}>ปิดค่ายและปิดระบบ</Button>
    </Page>
  );
}
