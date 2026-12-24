import { useMe } from "../../auth/SessionProvider";
import { ActivityTabs } from "../admin/ActivityTabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { SpecialActivity, SpecialStatus } from "../../api/types";
import { SPECIAL_STATUS_LABEL } from "../../api/types";
import { Alert, Async, Badge, Button, Card, Chip, Chips, EmptyState, Note, Pill, Sheet, TextInput, Toggle } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatDuration, formatWhen } from "../../lib/time";

const TONE: Record<SpecialStatus, "dark" | "muted" | "pink"> = { open: "dark", draft: "muted", closed: "pink" };

function meta(a: SpecialActivity): string {
  const parts = [a.points ? `+${a.points} คะแนน` : "รอกำหนดคะแนน"];
  if (a.status === "draft") parts.push(`ฉบับร่าง · สร้างโดย${a.createdBy?.name ?? ""} · ยังไม่มีใครเห็น · ปิดรับหลังเปิด ${formatDuration(a.durationMinutes ?? 0)}`);
  if (a.status === "open") parts.push(`เปิด ${formatWhen(a.openedAt)} · ปิดรับ ${formatWhen(a.closesAt)}`);
  if (a.status === "closed") parts.push(`ปิดรับแล้ว ${formatWhen(a.closesAt)}`);
  if (a.status !== "draft" && a.totalGroups) parts.push(`ส่งแล้ว ${a.submittedGroups ?? 0}/${a.totalGroups} กลุ่ม`);
  return parts.join(" · ");
}

/** 3.1 (activity staff) and 4.13 (admin: every creator, extend, delete). */
export function SpecialManagePage({ admin = false }: { admin?: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const readOnly = useReadOnly("activity");
  const [status, setStatus] = useState<SpecialStatus | "">("");
  const [extending, setExtending] = useState<SpecialActivity | null>(null);
  const me = useMe();
  const key = [admin ? "admin" : "staff", "special", status];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => (admin ? endpoints.admin.special({ status: status || undefined }, signal) : endpoints.staffSpecial(status || undefined, signal)),
    refetchInterval: 30_000,
  });

  const toggle = useMutation({
    mutationFn: (a: SpecialActivity) => (a.status === "open" ? endpoints.closeSpecial(a.id!) : endpoints.openSpecial(a.id!)),
    onMutate: async (a) => {
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<SpecialActivity[]>(key);
      queryClient.setQueryData<SpecialActivity[]>(key, (list) => list?.map((x) => (x.id === a.id ? { ...x, status: a.status === "open" ? "closed" : "open" } : x)));
      return { prev };
    },
    onError: (_e, _a, ctx) => { if (ctx?.prev) queryClient.setQueryData(key, ctx.prev); },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["special"] }).then(() => queryClient.invalidateQueries({ queryKey: [admin ? "admin" : "staff", "special"] })),
  });
  const remove = useMutation({
    mutationFn: (id: string) => admin ? endpoints.admin.deleteSpecial(id) : endpoints.deleteSpecial(id),
    onSuccess: () => queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey.some(key => ["special", "submissions", "home", "dashboard"].includes(String(key))) }),
  });
  const [confirmDelete, setConfirmDelete] = useState<SpecialActivity | null>(null);

  return (
    <Page title={admin ? "จัดการกิจกรรม" : "กิจกรรมพิเศษ"}>
      {admin && <ActivityTabs value="special" />}
      <Link className="button button--primary" to={admin ? "/admin/activities/special/new" : "/staff/special/new"}><Plus size={20} aria-hidden="true" /><span>สร้างกิจกรรมพิเศษ</span></Link>
      {!admin && <Note tone="pink" icon={<Sparkles size={16} />}>สร้างเก็บไว้เป็นฉบับร่างก่อนได้ น้องเห็นเฉพาะกิจกรรมที่เปิดแล้ว</Note>}
      {!admin && <Button variant="secondary" onClick={() => navigate("/staff/evidence")}>ตรวจดูหลักฐาน</Button>}
      <Chips>
        <Chip on={!status} onClick={() => setStatus("")}>ทั้งหมด</Chip>
        {(["draft", "open", "closed"] as SpecialStatus[]).map((s) => <Chip key={s} on={status === s} onClick={() => setStatus(s)}>{SPECIAL_STATUS_LABEL[s]}</Chip>)}
      </Chips>
      {toggle.error && <Alert>{errorMessage(toggle.error)}</Alert>}
      <Async query={query}>
        {(list) => list.length ? (
          <div style={{ display: "grid", gap: 10 }}>
            {list.map((a) => {
              const owner = admin || Boolean(me.impersonating) || (!!me.user?.id && a.createdBy?.id === me.user.id);
              const editable = !readOnly && (owner || a.canManage);
              const editPath = admin ? `/admin/activities/special/${a.id}` : `/staff/special/${a.id}/edit`;
              return (
                <Card pad key={a.id} className={a.status === "open" ? undefined : ""}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <strong style={{ flex: 1, overflowWrap: "anywhere" }}>{editable ? <Link to={editPath}>{a.title}</Link> : a.title}</strong>
                    <Toggle label={a.status === "open" ? "ปิดรับ" : "เปิดให้น้องเห็น"} checked={a.status === "open"} disabled={!owner || readOnly || toggle.isPending || remove.isPending} onChange={() => toggle.mutate(a)} />
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Badge tone="pink">{a.points ? `+${a.points} คะแนน` : "รอกำหนดคะแนน"}</Badge>
                    {a.status && <Badge tone={TONE[a.status]}>{SPECIAL_STATUS_LABEL[a.status]}</Badge>}
                  </div>
                  <span className="muted" style={{ fontSize: 12, display: "flex", gap: 4, alignItems: "center" }}><Clock size={12} aria-hidden="true" />{meta(a)}</span>
                  {editable && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {admin && a.status === "open" && <Pill onClick={() => setExtending(a)}>+ ขยายเวลา</Pill>}
                      <Pill onClick={() => navigate(editPath)}>แก้ไข</Pill>
                      <Pill danger onClick={() => { remove.reset(); setConfirmDelete(a); }}>ลบ</Pill>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : <EmptyState icon={<Sparkles />} title="ยังไม่มีกิจกรรมพิเศษ" />}
      </Async>
      {admin && <Note tone="pink" icon={<Sparkles size={16} />}>Admin แก้ / ลบ / ขยายเวลา กิจกรรมพิเศษของพี่กิจทุกคนได้</Note>}
      <ExtendSheet activity={extending} onClose={() => setExtending(null)} />
      <Sheet open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="ลบกิจกรรมพิเศษ?">
        <p>ลบ “{confirmDelete?.title}” น้องจะไม่เห็นกิจกรรมนี้อีก คะแนนที่อนุมัติไปแล้วยังอยู่ในประวัติ</p>
        {remove.error && <Alert>{errorMessage(remove.error)}</Alert>}
        <Button variant="danger" disabled={readOnly || remove.isPending} loading={remove.isPending} onClick={() => confirmDelete?.id && remove.mutate(confirmDelete.id, { onSuccess: () => setConfirmDelete(null) })}>ลบกิจกรรม</Button>
      </Sheet>
    </Page>
  );
}

function ExtendSheet({ activity, onClose }: { activity: SpecialActivity | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [minutes, setMinutes] = useState("30");
  const extend = useMutation({
    mutationFn: () => endpoints.admin.extendSpecial(activity!.id!, Number(minutes)),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "special"] }); onClose(); },
  });
  return (
    <Sheet open={Boolean(activity)} onClose={onClose} title="ขยายเวลาปิดรับ">
      <p className="muted">{activity?.title} · ตอนนี้ปิดรับ {formatWhen(activity?.closesAt)}</p>
      <TextInput label="ขยายอีก (นาที)" type="number" inputMode="numeric" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} suffix="นาที" />
      {extend.error && <Alert>{errorMessage(extend.error)}</Alert>}
      <Button loading={extend.isPending} disabled={!(Number(minutes) > 0)} onClick={() => extend.mutate()}>ขยายเวลา</Button>
    </Sheet>
  );
}
