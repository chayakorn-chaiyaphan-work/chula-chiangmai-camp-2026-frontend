import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Lock } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { Department, PresenceItem, PresenceStatus, SubjectType } from "../../api/types";
import { DEPARTMENT_LABEL, PRESENCE_LABEL } from "../../api/types";
import { Alert, Async, Avatar, Badge, Button, Chip, ChipSelect, Chips, ChipSep, EmptyState, Note, Pill, Row, SearchInput, Segmented, Sheet, Stat, TextArea } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

const STATUS_TONE: Record<PresenceStatus, "dark" | "gold" | "pink" | "muted"> = { in_camp: "dark", temporarily_out: "gold", left_camp: "pink", not_arrived: "muted" };
const PARTICIPANT_STATUSES: PresenceStatus[] = ["in_camp", "temporarily_out", "left_camp", "not_arrived"];
const STAFF_STATUSES: PresenceStatus[] = ["in_camp", "temporarily_out", "left_camp"];

/** 2.5 / 2.6 (read-only for staff) and 4.5 / 4.6 (admin can edit). Filters live in the URL. */
export function PresencePage({ admin = false }: { admin?: boolean }) {
  const [params, setParams] = useSearchParams();
  const type = (params.get("type") === "staff" ? "staff" : "participant") as SubjectType;
  const status = (params.get("status") || "") as PresenceStatus | "";
  const groupId = params.get("groupId") || "";
  const department = (params.get("department") || "") as Department | "";
  const q = params.get("q") || "";
  const deferredQ = useDeferredValue(q);
  const readOnly = useReadOnly();
  const [editing, setEditing] = useState<PresenceItem | null>(null);

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    setParams(next, { replace: true });
  };

  const groups = useQuery({ queryKey: ["scoreboard"], queryFn: ({ signal }) => endpoints.scoreboard(signal), enabled: type === "participant" });
  const query = useQuery({
    queryKey: ["presence", type, status, groupId, department, deferredQ],
    queryFn: ({ signal }) => endpoints.presence({ type, status: status || undefined, groupId: type === "participant" ? groupId || undefined : undefined, department: type === "staff" ? department || undefined : undefined, q: deferredQ || undefined }, signal),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const statuses = type === "participant" ? PARTICIPANT_STATUSES : STAFF_STATUSES;
  const groupOptions = [{ value: "", label: "ทั้งหมด" }, ...(groups.data?.entries ?? []).map((e) => ({ value: e.group?.id ?? "", label: e.group?.name ?? "" }))];
  const deptOptions = [{ value: "", label: "ทั้งหมด" }, ...Object.entries(DEPARTMENT_LABEL).map(([value, label]) => ({ value, label }))];

  return (
    <Page title="สถานะในค่าย" back={admin ? "/admin/manage" : undefined}>
      <Segmented label="ประเภท" value={type} onChange={(v) => set({ type: v === "participant" ? "" : v, status: "", groupId: "", department: "" })} options={[{ value: "participant", label: "ลูกค่าย" }, { value: "staff", label: "Staff" }]} />
      {query.data?.summary && (
        <div className="stats">
          {statuses.map((s) => (
            <Stat key={s} value={query.data.summary?.[s] ?? 0} label={PRESENCE_LABEL[s]} tone={s === "in_camp" ? "dark" : s === "temporarily_out" ? "gold" : s === "left_camp" ? "pink" : "subtle"} active={status === s} onClick={() => set({ status: status === s ? "" : s })} />
          ))}
        </div>
      )}
      <SearchInput value={q} onChange={(v) => set({ q: v })} placeholder={type === "participant" ? "ค้นหาชื่อน้อง หรือกลุ่ม" : "ค้นหาชื่อพี่ หรือฝ่าย"} />
      <Chips>
        {type === "participant"
          ? <ChipSelect label="กลุ่ม" value={groupId} onChange={(v) => set({ groupId: v })} options={groupOptions} />
          : <ChipSelect label="ฝ่าย" value={department} onChange={(v) => set({ department: v })} options={deptOptions} />}
        <ChipSep />
        <Chip on={!status} onClick={() => set({ status: "" })}>ทั้งหมด</Chip>
        {statuses.map((s) => <Chip key={s} on={status === s} onClick={() => set({ status: s })}>{PRESENCE_LABEL[s]}</Chip>)}
      </Chips>
      <Async query={query}>
        {(data) => (data.items ?? []).length ? (
          <div className="card list">
            {(data.items ?? []).map((it) => (
              <Row
                key={it.subject?.id}
                lead={<Avatar name={it.subject?.nickname || it.subject?.name} size="small" tone={type === "participant" ? "pink" : undefined} />}
                title={<>{type === "participant" ? "น้อง" : "พี่"}{it.subject?.nickname || it.subject?.name} {it.status && <Badge tone={STATUS_TONE[it.status]}>{PRESENCE_LABEL[it.status]}</Badge>}</>}
                sub={<>
                  {type === "participant" ? it.subject?.groupName : it.subject?.department}
                  <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                    <Clock size={12} aria-hidden="true" />
                    {it.source === "checkin" ? "เช็คชื่อ" : it.status === "in_camp" ? "เข้า" : "ออก"} {formatWhen(it.updatedAt)}{it.note ? ` · ${it.note}` : ""}
                  </span>
                </>}
                trail={admin && !readOnly ? <Pill onClick={() => setEditing(it)}>แก้ไข</Pill> : undefined}
              />
            ))}
          </div>
        ) : <EmptyState title="ไม่พบรายชื่อตามตัวกรองนี้" />}
      </Async>
      {!admin && <Note icon={<Lock size={16} />}>ดูได้อย่างเดียว · แก้ไขสถานะได้เฉพาะ admin</Note>}
      {admin && <PresenceEditSheet item={editing} type={type} onClose={() => setEditing(null)} />}
    </Page>
  );
}

function PresenceEditSheet({ item, type, onClose }: { item: PresenceItem | null; type: SubjectType; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<PresenceStatus | "">("");
  const [note, setNote] = useState("");
  const [lastId, setLastId] = useState<string | undefined>();
  const id = item?.subject?.id;
  if (id !== lastId) {
    setLastId(id);
    setStatus(item?.status ?? "");
    setNote("");
  }
  const history = useQuery({ queryKey: ["presence", "history", type, id], queryFn: ({ signal }) => endpoints.admin.presenceHistory(type, id!, signal), enabled: Boolean(id) });
  const save = useMutation({
    mutationFn: () => endpoints.admin.updatePresence({ subjectType: type, subjectId: id!, status: status as PresenceStatus, note: note.trim() || undefined }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["presence"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      onClose();
    },
  });
  const needNote = status === "temporarily_out" || status === "left_camp";
  const statuses = (type === "participant" ? PARTICIPANT_STATUSES : STAFF_STATUSES).filter((s) => s !== "not_arrived");
  const hints: Record<string, string> = { in_camp: "อยู่ในค่ายและพร้อมทำงาน/ร่วมกิจกรรม", temporarily_out: "ออกไปแล้วจะกลับมา ต้องใส่หมายเหตุ", left_camp: "ออกจากค่ายไม่กลับมาแล้ว ต้องใส่หมายเหตุ" };

  return (
    <Sheet open={Boolean(item)} onClose={onClose} title={`แก้ไขสถานะ · ${type === "participant" ? "น้อง" : "พี่"}${item?.subject?.nickname || item?.subject?.name || ""}`}>
      <div className="card list" role="radiogroup" aria-label="สถานะ">
        {statuses.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={status === s} className="row" onClick={() => setStatus(s)} style={status === s ? { background: "var(--bg-subtle)" } : undefined}>
            <span className="row__body"><span className="row__title">{PRESENCE_LABEL[s]}</span><span className="row__sub">{hints[s]}</span></span>
            {status === s && <Badge tone="dark">เลือก</Badge>}
          </button>
        ))}
      </div>
      <TextArea label={`หมายเหตุ${needNote ? " (ต้องกรอก)" : ""}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ไปห้องพยาบาลกับพี่แพร กลับ 12:00" />
      {(history.data ?? []).length > 0 && (
        <div className="note" style={{ flexDirection: "column", alignItems: "flex-start" }}>
          <strong>ประวัติ</strong>
          {(history.data ?? []).slice(0, 5).map((h, i) => (
            <span key={i}>{formatWhen(h.createdAt)} {h.status ? PRESENCE_LABEL[h.status] : ""}{h.note ? ` · ${h.note}` : ""} (โดย {h.createdByName})</span>
          ))}
        </div>
      )}
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={!status || (needNote && !note.trim())} onClick={() => save.mutate()}>บันทึกสถานะ</Button>
    </Sheet>
  );
}
