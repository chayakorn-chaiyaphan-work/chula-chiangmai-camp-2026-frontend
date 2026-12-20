import { useSearch } from "../../lib/useSearch";
import { ExcelDownload, ReportViewer } from "../../components/ReportTools";
import { adminSettingsQuery } from "../../api/queries";
import { logPreview } from "../../api/preview";
import { examples, startExample, type Example } from "../../api/previewExample";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Clock, Copy, FileSpreadsheet, Navigation, CircleAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { AuditLog, CampSettings } from "../../api/types";
import { Alert, Async, Button, Card, Chip, Chips, EmptyState, FieldPair, List, Note, Row, SearchInput, Segmented, Skeletons, TextInput, Toggle } from "../../components/ui";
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
            <ReportViewer type={r.type} title={r.title} />
            <ExcelDownload url={endpoints.admin.reportUrl(r.type, "xlsx")} name={r.type} />
          </div>
        </Card>
      ))}
      <Note icon={<Clock size={16} />}>การส่งออกข้อมูลส่วนตัวถูกบันทึกใน log ว่าใครดาวน์โหลด เมื่อไร</Note>
    </Page>
  );
}

/** 4.25 — role preview. */
export function ViewAsPage() {
  const { setProfile } = useSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [revealed, setRevealed] = useState(false);
  const shared = useQuery({
    queryKey: ["admin", "preview-source"],
    queryFn: async ({ signal }) => {
      const [settings, board, schedule, special, map, news] = await Promise.all([
        endpoints.admin.settings(signal), endpoints.scoreboard(signal), endpoints.schedule(undefined, signal),
        endpoints.admin.special({}, signal), endpoints.campMap(signal), endpoints.admin.announcements({ status: "published" }, signal),
      ]);
      return { settings, board, schedule, special, map, news };
    },
  });
  function open(key: Example, data: NonNullable<typeof shared.data>) {
    client.clear();
    logPreview("enter",key);
    setProfile(startExample(key, { ...data, facultyStatus: revealed ? "revealed" : "pending" }));
    navigate(key === "participant" ? "/home" : "/staff", { replace: true });
  }
  return (
    <Page title="ตัวอย่างตามบทบาท" back="/admin/manage">
      <Note icon={<Navigation size={16} />}>ใช้ข้อมูลส่วนกลางของค่ายและบุคคลจำลอง การทดลองจะไม่เปลี่ยนข้อมูลจริง</Note>
      <label><input type="checkbox" checked={revealed} onChange={e => setRevealed(e.target.checked)} /> จำลองลูกค่ายหลังประกาศผลคณะ</label>
      <Async query={shared}>{data => (
      <List>
        {(Object.keys(examples) as Example[]).map(key => <Row key={key} title={examples[key]} sub="เปิดตัวอย่าง" onClick={() => open(key, data)} />)}
      </List>
      )}</Async>
    </Page>
  );
}

/** 4.26 */
export function AuditPage() {
  const [kind, setKind] = useState<"view" | "change">("view");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const deferred = useSearch(q);
  const query = useInfiniteQuery({
    queryKey: ["admin", "audit", kind, category, deferred],
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page: AuditLog[]) => page.length === 100 ? page.at(-1)?.id : undefined,
    select: data => data.pages.flat(),
    queryFn: ({ signal, pageParam }) => endpoints.admin.audit({ cursor: pageParam, kind: category === "export" ? "export" : kind, category: category && category !== "export" ? category : undefined, q: deferred || undefined }, signal) });
  return (
    <Page title="บันทึก (log)" back="/admin/manage">
      <Segmented label="ประเภท log" value={kind} onChange={(v) => { setKind(v); setCategory(""); }} options={[{ value: "view", label: "เข้าดูข้อมูล" }, { value: "change", label: "การแก้ไข" }]} />
      {kind === "view" && <Chips>{([["", "ทั้งหมด"], ["health", "สุขภาพ"], ["contact", "เบอร์ติดต่อ"], ["export", "ส่งออก"]] as const).map(([k, l]) => <Chip key={k} on={category === k} onClick={() => setCategory(k)}>{l}</Chip>)}</Chips>}
      <SearchInput value={q} onChange={setQ} placeholder="ค้นหาชื่อคนดู หรือคนที่ถูกดู" />
      <Async query={query}>
        {(list) => list.length ? (
          <List>
            {list.map((l) => <Row key={l.id} lead={<span className="icon-tile"><Clock size={16} /></span>} title={`${l.actorName} · ${l.action}${l.targetName ? ` · ${l.targetName}` : ""}`} sub={`${l.actorRole ?? ""}${l.impersonatingName ? ` (ดูแทน ${l.impersonatingName})` : ""} · ${formatWhen(l.createdAt)}`} />)}
          </List>
        ) : <EmptyState title="ยังไม่มีบันทึก" />}
      </Async>
      {query.hasNextPage && <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>โหลดเพิ่มเติม</Button>}
      <Note>แก้หรือลบ log ไม่ได้</Note>
    </Page>
  );
}

/** 4.27 */
export function SettingsPage() {
  const query = useQuery(adminSettingsQuery);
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
  const save = useMutation({ mutationFn: () => endpoints.admin.updateSettings({ campName: s.campName, startsOn: s.startsOn, endsOn: s.endsOn, emergencyPhone: s.emergencyPhone, emergencyPhone2: s.emergencyPhone2, checkinRoundsPerDay: s.checkinRoundsPerDay, features: s.features, scoreboardVisible: s.scoreboardVisible }), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }) });
  const feature = (k: keyof NonNullable<CampSettings["features"]>, label: string) => (
    <Row title={label} trail={<Toggle label={label} checked={f[k] !== false} disabled={readOnly} onChange={(v) => setS({ ...s, features: { ...f, [k]: v } })} />} />
  );
  return (
    <>
      <TextInput label="ชื่อค่าย" value={s.campName ?? ""} onChange={(e) => setS({ ...s, campName: e.target.value })} />
      <FieldPair>
        <TextInput label="เริ่มค่าย" type="date" value={s.startsOn ?? ""} onChange={(e) => setS({ ...s, startsOn: e.target.value })} />
        <TextInput label="จบค่าย" type="date" value={s.endsOn ?? ""} onChange={(e) => setS({ ...s, endsOn: e.target.value })} />
      </FieldPair>
      <TextInput label="เบอร์ประธานค่าย 1" type="tel" value={s.emergencyPhone ?? ""} onChange={(e) => setS({ ...s, emergencyPhone: e.target.value })} />
      <TextInput label="เบอร์ประธานค่าย 2" type="tel" value={s.emergencyPhone2 ?? ""} onChange={(e) => setS({ ...s, emergencyPhone2: e.target.value })} />
      <TextInput label="รอบเช็คชื่อต่อวัน" type="number" min={1} value={String(s.checkinRoundsPerDay ?? "")} onChange={(e) => setS({ ...s, checkinRoundsPerDay: Number(e.target.value) || undefined })} suffix="รอบ" />
      <p className="group-label">เปิด / ปิดฟีเจอร์</p>
      <List>
        <Row title="หน้าอันดับให้น้องเห็น" trail={<Toggle label="หน้าอันดับให้น้องเห็น" checked={Boolean(s.scoreboardVisible)} disabled={readOnly} onChange={(v) => setS({ ...s, scoreboardVisible: v })} />} />
        {feature("specialActivities", "กิจกรรมพิเศษ")}
        {feature("emergencyButton", "ปุ่มฉุกเฉินของลูกค่าย")}
        {feature("friendProfiles", "น้องดูข้อมูลเพื่อนในกลุ่มได้")}
      </List>
      <Note>แก้ชื่อกลุ่มได้ที่ จัดการ › คนและกลุ่ม</Note>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      {save.isSuccess && <Alert ok>บันทึกแล้ว</Alert>}
      {s.startsOn && s.endsOn && s.endsOn < s.startsOn && <Alert>วันจบค่ายต้องไม่อยู่ก่อนวันเริ่มค่าย</Alert>}
      <Button loading={save.isPending} disabled={readOnly || Boolean(s.startsOn && s.endsOn && s.endsOn < s.startsOn)} onClick={() => save.mutate()}>บันทึกการตั้งค่า</Button>
    </>
  );
}

const CONFIRM_TEXT = "ปิดค่าย26";

/** 4.28 */
export function CloseCampPage() {
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const settings = useQuery(adminSettingsQuery);
  const [typed, setTyped] = useState("");
  const [days, setDays] = useState("");
  const close = useMutation({ mutationFn: () => endpoints.admin.closeCamp(typed), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }) });
  const retention = useMutation({
    mutationFn: () => endpoints.admin.updateSettings({ personalDataRetentionDays: Number(days) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      setDays("");
    },
  });
  const s = settings.data;
  const copy = () => navigator.clipboard?.writeText(CONFIRM_TEXT).catch(() => undefined);
  return (
    <Page title="ปิดค่าย" back="/admin/manage">
      <Note tone="danger" icon={<CircleAlert size={16} />}>การปิดค่ายย้อนกลับไม่ได้ · ลูกค่ายและ staff จะเข้าแอปไม่ได้</Note>
      {s?.closedAt && <Alert ok>ปิดค่ายแล้วเมื่อ {formatWhen(s.closedAt)}</Alert>}
      <p className="group-label">ก่อนปิดค่าย</p>
      <List>
        <Row lead={<CircleCheck size={18} className={s?.scoresLocked ? "accent-text" : "muted"} />} title="ล็อกคะแนนและประกาศผล" sub={s?.scoresLocked ? "ล็อกแล้ว" : "ยังไม่ได้ล็อก"} to="/admin/scores/history" />
        <Row lead={<CircleCheck size={18} className="muted" />} title="ส่งออกรายงานเก็บไว้" sub="คะแนน · รายชื่อ · เช็คชื่อ" to="/admin/reports" />
        <Row lead={<CircleCheck size={18} className="muted" />} title="แจ้งทุกคนว่าแอปจะปิด" sub="เขียนประกาศ" to="/admin/announcements/new" />
      </List>
      <p className="group-label">ข้อมูลส่วนตัว (PDPA)</p>
      {s?.retentionCompletedAt ? <Alert ok>ล้างข้อมูลติดต่อและสุขภาพแล้ว {formatWhen(s.retentionCompletedAt)}</Alert> :
        s?.retentionDueAt ? <Note>กำหนดล้างข้อมูลติดต่อและสุขภาพ {formatWhen(s.retentionDueAt)}</Note> :
        s?.closedAt ? <Note>ไม่มีการตั้งเวลาล้างข้อมูล</Note> : <>
      <TextInput label="ลบเบอร์ ผู้ติดต่อฉุกเฉิน และข้อมูลสุขภาพ อัตโนมัติหลังจบค่าย" type="number" min={1} suffix="วัน" value={days || String(s?.personalDataRetentionDays ?? "")} onChange={(e) => setDays(e.target.value)} />
      {days && <Button variant="secondary" loading={retention.isPending} disabled={readOnly || !Number.isInteger(Number(days)) || Number(days) < 1 || Number(days) > 36500} onClick={() => retention.mutate()}>บันทึกระยะเวลาเก็บข้อมูล</Button>}
      {retention.error && <Alert>{errorMessage(retention.error)}</Alert>}
      {days && <Note>บันทึกระยะเวลาเก็บข้อมูลก่อนยืนยันปิดค่าย</Note>}
      </>}
      <TextInput label={<>พิมพ์ “{CONFIRM_TEXT}” เพื่อยืนยัน <button type="button" className="pill" onClick={copy} aria-label="คัดลอกข้อความยืนยัน"><Copy size={12} /></button></>} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      {close.error && <Alert>{errorMessage(close.error)}</Alert>}
      <Button variant="danger" loading={close.isPending} disabled={!s || !!days || retention.isPending || typed !== CONFIRM_TEXT || readOnly || Boolean(s?.closedAt)} onClick={() => close.mutate()}>ปิดค่ายและปิดระบบ</Button>
    </Page>
  );
}
