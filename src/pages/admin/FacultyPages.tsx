import { useSearch } from "../../lib/useSearch";
import { adminGroupsQuery } from "../../api/queries";
import { GroupFilter } from "../../components/RosterFilters";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, FileSpreadsheet, Sparkles, CircleAlert } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import { Alert, Async, Avatar, Badge, Button, Chip, ChipSep, Chips, EmptyState, List, Note, ProfileHeader, Row, SearchInput, Sheet, Stat, StatsGrid, TextInput, Toggle } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

/** Convert an ISO time to the value of <input type="datetime-local"> in Bangkok time. */
function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) + 7 * 3600_000);
  return d.toISOString().slice(0, 16);
}
function fromLocalInput(value: string): string | null {
  return value ? new Date(`${value}:00+07:00`).toISOString() : null;
}

/** 4.29 — results are announced to everyone at once; admin can edit anytime. */
export function FacultyPage() {
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const [groupId, setGroupId] = useState("");
  const [has, setHas] = useState<"all" | "with" | "missing">("all");
  const [q, setQ] = useState("");
  const deferred = useSearch(q);
  const [scheduling, setScheduling] = useState(false);
  const [confirmNow, setConfirmNow] = useState(false);
  const groups = useQuery(adminGroupsQuery);
  const query = useQuery({ queryKey: ["admin", "faculty", groupId, has, deferred], queryFn: ({ signal }) => endpoints.admin.faculty({ groupId: groupId || undefined, has, q: deferred || undefined }, signal) });
  const revealNow = useMutation({
    mutationFn: () => endpoints.admin.revealFacultyNow(),
    onSuccess: async () => { setConfirmNow(false); await queryClient.invalidateQueries({ queryKey: ["admin", "faculty"] }); },
  });
  const reveal = query.data?.reveal;
  const missing = query.data?.summary?.missing ?? 0;

  return (
    <Page title="ผลคณะของน้อง" back="/admin/manage">
      <List>
        <Row title={`สถานะ: ${reveal?.revealed ? "ประกาศแล้ว" : "ยังไม่ประกาศ"}`} sub={reveal?.revealed ? "น้องเห็นผลของตัวเองในหน้าหลัก" : "น้องทุกคนเห็นการ์ด “รอประกาศผล” ในหน้าหลัก"} trail={<Badge tone={reveal?.revealed ? "dark" : "muted"}>{reveal?.revealed ? "ประกาศแล้ว" : "ยังไม่ประกาศ"}</Badge>} />
        {!reveal?.revealed && (
          <>
            <Row title="ตั้งเวลาประกาศพร้อมกันทุกคน" sub="ตามเวลาเซิร์ฟเวอร์ · เปลี่ยนได้ก่อนถึงเวลา" onClick={readOnly ? undefined : () => setScheduling(true)} trail={<span className="pill">{reveal?.revealAt ? formatWhen(reveal.revealAt) : "ยังไม่ตั้ง"}</span>} chevron={false} />
            <Row title="ประกาศตอนนี้เลย" sub="ทุกคนเห็นพร้อมกัน · เห็นเฉพาะผลของตัวเอง" trail={<Toggle label="ประกาศตอนนี้เลย" checked={false} disabled={readOnly} onChange={() => setConfirmNow(true)} />} />
          </>
        )}
      </List>
      {query.data?.summary && (
        <StatsGrid>
          <Stat value={query.data.summary.withResults ?? 0} label="มีผลแล้ว" />
          <Stat tone="pink" value={missing} label="ยังไม่มีผล" />
        </StatsGrid>
      )}
      {missing > 0 && !reveal?.revealed && <Note tone="pink" icon={<CircleAlert size={16} />}>ยังมีน้อง {missing} คนที่ไม่มีผล · ระบบจะเตือนก่อนประกาศ</Note>}
      <List><Row lead={<FileSpreadsheet size={18} className="accent-text" />} title="นำเข้าผลคณะจาก Excel" sub="รหัสน้อง, คณะที่ 1, คณะที่ 2, คณะที่ 3" to="/admin/import?type=faculty_results" /></List>
      <SearchInput value={q} onChange={setQ} placeholder="ค้นหาชื่อน้อง" />
      <Chips>
        <GroupFilter value={groupId} onChange={setGroupId} groups={groups.data} />
        <ChipSep />
        {([["all", "ทั้งหมด"], ["with", "มีผลแล้ว"], ["missing", "ยังไม่มีผล"]] as const).map(([k, label]) => <Chip key={k} on={has === k} onClick={() => setHas(k)}>{label}</Chip>)}
      </Chips>
      <Async query={query}>
        {(data) => (data.items ?? []).length ? (
          <List>
            {(data.items ?? []).map((it) => {
              const r = it.results;
              const text = r ? [r.faculty1, r.faculty2, r.faculty3].filter(Boolean).join(" · ") : "ยังไม่มีผล";
              return <Row key={it.participant?.id} lead={<Avatar src={it.participant?.pictureUrl} name={it.participant?.nickname || it.participant?.name} size="small" tone="pink" />} title={`น้อง${it.participant?.nickname || it.participant?.name} · ${it.participant?.groupName ?? ""}`} sub={r ? text : <span className="danger-text">{text}</span>} to={`/admin/faculty/${it.participant?.id}`} />;
            })}
          </List>
        ) : <EmptyState title="ไม่พบน้องตามตัวกรองนี้" />}
      </Async>
      <Note icon={<Clock size={16} />}>admin แก้ผลได้ทุกเมื่อ · หลังประกาศแล้ว น้องจะเห็นผลที่แก้ทันที · ทุกการแก้ถูกบันทึกใน log</Note>
      <ScheduleSheet open={scheduling} current={reveal?.revealAt} onClose={() => setScheduling(false)} />
      <Sheet open={confirmNow} onClose={() => setConfirmNow(false)} title="ประกาศผลคณะตอนนี้?">
        <p>น้องทุกคนจะเห็นผลของตัวเองพร้อมกันทันที{missing ? ` · ยังมี ${missing} คนที่ไม่มีผล` : ""}</p>
        {revealNow.error && <Alert>{errorMessage(revealNow.error)}</Alert>}
        <Button loading={revealNow.isPending} onClick={() => revealNow.mutate()}>ยืนยันประกาศตอนนี้</Button>
      </Sheet>
    </Page>
  );
}

function ScheduleSheet({ open, current, onClose }: { open: boolean; current?: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(toLocalInput(current));
  const save = useMutation({
    mutationFn: (next: string | null) => endpoints.admin.setFacultyReveal(next),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "faculty"] }); onClose(); },
  });
  return (
    <Sheet open={open} onClose={onClose} title="ตั้งเวลาประกาศผล">
      <TextInput label="วันและเวลา (เวลาประเทศไทย)" type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} />
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={!value} onClick={() => save.mutate(fromLocalInput(value))}>บันทึกเวลา</Button>
      {current && <Button variant="secondary" onClick={() => save.mutate(null)}>ยกเลิกการตั้งเวลา</Button>}
    </Sheet>
  );
}

/** 4.30 */
export function FacultyEditPage() {
  const { participantId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const query = useQuery({ queryKey: ["admin", "faculty", "", "all", ""], queryFn: ({ signal }) => endpoints.admin.faculty({ has: "all" }, signal) });
  const item = query.data?.items?.find((i) => i.participant?.id === participantId);
  return (
    <Page title="แก้ผลคณะรายคน" back="/admin/faculty">
      <Async query={query}>
        {() => item ? <FacultyForm pictureUrl={item.participant?.pictureUrl} key={participantId} participantId={participantId} name={`น้อง${item.participant?.nickname || item.participant?.name} · ${item.participant?.groupName ?? ""}`} initial={[item.results?.faculty1 ?? "", item.results?.faculty2 ?? "", item.results?.faculty3 ?? ""]} revealed={Boolean(query.data?.reveal?.revealed)} readOnly={readOnly} onSaved={async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "faculty"] }); navigate("/admin/faculty"); }} /> : <Alert>ไม่พบน้องคนนี้</Alert>}
      </Async>
    </Page>
  );
}

function FacultyForm({ pictureUrl, participantId, name, initial, revealed, readOnly, onSaved }: { pictureUrl?: string; participantId: string; name: string; initial: string[]; revealed: boolean; readOnly: boolean; onSaved: () => void }) {
  const [values, setValues] = useState(initial);
  const save = useMutation({
    mutationFn: () => endpoints.admin.setFaculty(participantId, { faculty1: values[0].trim() || null, faculty2: values[1].trim() || null, faculty3: values[2].trim() || null }),
    onSuccess: onSaved,
  });
  return (
    <>
      <ProfileHeader><Avatar src={pictureUrl} name={name} size="large" tone="pink" /><h2>{name}</h2></ProfileHeader>
      {values.map((v, i) => (
        <TextInput key={i} label={`คณะที่ ${i + 1}`} value={v} onChange={(e) => setValues(values.map((x, j) => (j === i ? e.target.value : x)))} placeholder="เช่น วิศวกรรมศาสตร์" />
      ))}
      <Note tone="pink" icon={<Sparkles size={16} />}>{revealed ? "ประกาศแล้ว น้องจะเห็นผลที่แก้ทันที" : "ประกาศพร้อมกันทุกคนตามเวลาที่ตั้งไว้"}</Note>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={readOnly} onClick={() => save.mutate()}>บันทึกการแก้ไข</Button>
      <Link to="/admin/faculty" className="button button--ghost">กลับ</Link>
    </>
  );
}
