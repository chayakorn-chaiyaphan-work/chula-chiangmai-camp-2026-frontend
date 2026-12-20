import { adminGroupsQuery, adminScheduleQuery } from "../../api/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { Announcement, AnnouncementInput, Department, MainActivity } from "../../api/types";
import { DEPARTMENT_LABEL } from "../../api/types";
import { Alert, Async, Badge, Button, Card, Chip, Chips, EmptyState, Field, FieldPair, List, Row, Sheet, Skeletons, TextArea, TextInput, Toggle } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

const DEPTS = Object.keys(DEPARTMENT_LABEL) as Department[];

function isoToParts(iso?: string): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const local = new Date(Date.parse(iso) + 7 * 3600_000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}
const partsToIso = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString();

/** 4.14 — add / edit a main activity. */
export function MainActivityFormPage() {
  const { id } = useParams();
  const list = useQuery({ ...adminScheduleQuery, enabled: Boolean(id) });
  if (id && list.isPending) return <Page title="แก้ไขกิจกรรมหลัก" back><Skeletons /></Page>;
  const current = list.data?.find((a) => a.id === id);
  if (id && !current) return <Page title="แก้ไขกิจกรรมหลัก" back><Alert>ไม่พบกิจกรรมนี้</Alert></Page>;
  return <MainActivityForm key={id ?? "new"} current={current} />;
}

function MainActivityForm({ current }: { current?: MainActivity }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const start = isoToParts(current?.startsAt);
  const end = isoToParts(current?.endsAt);
  const [name, setName] = useState(current?.name ?? "");
  const [campDay, setCampDay] = useState(String(current?.campDay ?? 1));
  const [date, setDate] = useState(start.date);
  const [from, setFrom] = useState(start.time);
  const [to, setTo] = useState(end.time);
  const [publish, setPublish] = useState(current?.status !== "draft");
  const [location, setLocation] = useState(current?.location ?? "");
  const [depts, setDepts] = useState<Department[]>(current?.responsibleDepartments ?? []);
  const [notes, setNotes] = useState(current?.staffNotes ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const schedule = useQuery(adminScheduleQuery);
  const existingDay = schedule.data?.find(a => a.id !== current?.id && a.status !== "cancelled" && a.campDay === Number(campDay));
  const expectedDate = isoToParts(existingDay?.startsAt).date;
  const mismatch = expectedDate && date && date !== expectedDate;
  const valid = !mismatch && name.trim() && date && from && (!to || to > from) && campDay !== "" && Number(campDay) >= 0;
  const done = async () => { await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes("schedule") || q.queryKey.includes("camp-map") }); navigate("/admin/activities", { replace: true }); };
  const save = useMutation({
    mutationFn: () => {
      const input = { name: name.trim(), campDay: Number(campDay), startsAt: partsToIso(date, from), endsAt: partsToIso(date, to || from), openEnd: !to, location: location.trim(), responsibleDepartments: depts, staffNotes: notes.trim(), status: publish ? ("published" as const) : ("draft" as const) };
      return current?.id ? endpoints.admin.updateActivity(current.id, input) : endpoints.admin.createActivity(input);
    },
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => endpoints.admin.deleteActivity(current!.id!), onSuccess: done });

  return (
    <Page title={current ? "แก้ไขกิจกรรมหลัก" : "เพิ่มกิจกรรมหลัก"} back="/admin/activities">
      <TextInput label="ชื่อกิจกรรม" value={name} onChange={(e) => setName(e.target.value)} />
      <FieldPair>
        <TextInput label="วันที่ของค่าย (0 = วันซ้อม)" type="number" min={0} inputMode="numeric" value={campDay} onChange={e => { const day = e.target.value; setCampDay(day); const item = schedule.data?.find(a => a.status !== "cancelled" && a.campDay === Number(day)); if (item?.startsAt) setDate(isoToParts(item.startsAt).date); }} />
        <TextInput label="วันที่" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </FieldPair>
      <FieldPair>
        <TextInput label="เริ่ม" type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextInput label="จบ (เว้นว่างได้)" type="time" value={to} onChange={(e) => setTo(e.target.value)} error={from && to && to <= from ? "เวลาจบต้องหลังเวลาเริ่ม" : undefined} />
      </FieldPair>
      <TextInput label="สถานที่" value={location} onChange={(e) => setLocation(e.target.value)} />
      <Field label="ฝ่ายที่รับผิดชอบ">
        <Chips wrap>{DEPTS.map((d) => <Chip key={d} on={depts.includes(d)} onClick={() => setDepts(depts.includes(d) ? depts.filter((x) => x !== d) : [...depts, d])}>{DEPARTMENT_LABEL[d]}</Chip>)}</Chips>
      </Field>
      <TextArea label="รายละเอียดสำหรับพี่ ๆ" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <label><input type="checkbox" checked={publish} onChange={e => setPublish(e.target.checked)} /> เผยแพร่ให้ทีมงานเห็น</label>
      {(save.error || remove.error) && <Alert>{errorMessage(save.error || remove.error)}</Alert>}
      {!valid && <small className="danger-text">{mismatch ? "วันที่ไม่ตรงกับตารางวันนี้ กรุณาเลือก " + expectedDate : !name.trim() ? "กรุณาระบุชื่อกิจกรรม" : "ตรวจสอบวันที่ วันค่าย และเวลาสิ้นสุดที่ต้องอยู่หลังเวลาเริ่ม"}</small>}
      <Button loading={save.isPending} disabled={!valid || readOnly} onClick={() => save.mutate()}>บันทึกกิจกรรม</Button>
      {current && !readOnly && <Button variant="ghost" className="danger-text" onClick={() => setConfirmDelete(true)}>ยกเลิกกิจกรรมนี้</Button>}
      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="ยกเลิกกิจกรรมหลัก?">
        <p>นำ “{current?.name}” ออกจากตาราง พี่ ๆ ทุกฝ่ายจะไม่เห็นอีก</p>
        <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>ยืนยันยกเลิกกิจกรรม</Button>
      </Sheet>
    </Page>
  );
}

/** 4.15 */
export function AnnouncementsPage() {
  const [filter, setFilter] = useState<"" | "pinned" | "draft">("");
  const query = useQuery({
    queryKey: ["admin", "announcements", filter],
    queryFn: ({ signal }) => endpoints.admin.announcements({ status: filter === "draft" ? "draft" : undefined, pinned: filter === "pinned" || undefined }, signal),
  });
  const audience = (a: { audience?: string; audienceDepartments?: string[] }) =>
    ({ all: "ทุกคน", participants: "ลูกค่าย", staff: "เฉพาะ staff", groups: "เลือกกลุ่ม", departments: "เลือกฝ่าย" } as Record<string, string>)[a.audience ?? "all"];
  return (
    <Page title="ประกาศ" back="/admin/manage">
      <Link className="button button--primary" to="/admin/announcements/new"><Plus size={20} aria-hidden="true" /><span>เขียนประกาศ</span></Link>
      <Chips>{([["", "ทั้งหมด"], ["pinned", "ปักหมุด"], ["draft", "ฉบับร่าง"]] as const).map(([k, l]) => <Chip key={k} on={filter === k} onClick={() => setFilter(k)}>{l}</Chip>)}</Chips>
      <Async query={query}>
        {(list) => list.length ? (
          <div style={{ display: "grid", gap: 10 }}>
            {list.map((a) => (
              <Card pad key={a.id}>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {a.pinned && <Badge tone="pink">ปักหมุด</Badge>}
                  {a.status === "draft" && <Badge tone="muted">ฉบับร่าง</Badge>}
                  <strong style={{ flex: 1 }}>{a.title}</strong>
                </div>
                <p style={{ fontSize: 14 }}>{a.message}</p>
                <span className="muted" style={{ fontSize: 12 }}>
                  {audience(a)} · {a.status === "draft" ? "ยังไม่เผยแพร่" : a.sendLine ? (a.deliveryStatus === "sent" ? `ส่ง LINE แล้ว ${a.recipientCount ?? ""} คน` : a.deliveryStatus === "failed" ? "ส่ง LINE ไม่สำเร็จ" : "กำลังส่ง LINE") : "ประกาศบนเว็บ"} · {a.createdByName} · {a.publishedAt && formatWhen(a.publishedAt)}
                </span>
                {a.id && <div><Link className="pill" to={`/admin/announcements/new?edit=${a.id}`}>{a.status === "draft" ? "แก้ไข / เผยแพร่" : "แก้ไข"}</Link></div>}
              </Card>
            ))}
          </div>
        ) : <EmptyState title="ยังไม่มีประกาศ" />}
      </Async>
    </Page>
  );
}

/** 4.16 */
export function AnnouncementFormPage() {
  const [params] = useSearchParams();
  const id = params.get("edit");
  const list = useQuery({ queryKey: ["admin", "announcements", "edit"], enabled: !!id,
    queryFn: ({ signal }) => endpoints.admin.announcements({}, signal) });
  const current = list.data?.find(a => a.id === id);
  if (id && list.isPending) return <Skeletons count={2} />;
  if (id && !current) return <Alert>ไม่พบประกาศ กรุณากลับไปที่รายการ</Alert>;
  return <AnnouncementForm key={id} current={current} />;
}

function AnnouncementForm({ current }: { current?: Announcement }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const groups = useQuery(adminGroupsQuery);
  const [title, setTitle] = useState(current?.title ?? "");
  const [message, setMessage] = useState(current?.message ?? "");
  const [audience, setAudience] = useState<AnnouncementInput["audience"]>(current?.audience ?? "all");
  const [groupIds, setGroupIds] = useState<string[]>(current?.audienceGroupIds ?? []);
  const [depts, setDepts] = useState<Department[]>(current?.audienceDepartments ?? []);
  const [pinned, setPinned] = useState(Boolean(current?.pinned));
  const [sendLine, setSendLine] = useState(false);
  const published = current?.status === "published";
  const target = { audience, audienceGroupIds: audience === "groups" ? groupIds : undefined, audienceDepartments: audience === "departments" ? depts : undefined };
  const recipients = useQuery({
    queryKey: ["admin", "line-recipients", target],
    queryFn: () => endpoints.admin.announcementAudience(target),
    enabled: sendLine && !published && !readOnly, staleTime: 0, retry: false,
  });
  const canSend = !sendLine || (recipients.data?.enabled && recipients.data.count > 0 && !recipients.isFetching && !recipients.error);
  const write = (data: AnnouncementInput) => current?.id ? endpoints.admin.updateAnnouncement(current.id, data) : endpoints.admin.publishAnnouncement(data);
  const valid = title.trim() && message.trim() && (audience !== "groups" || groupIds.length) && (audience !== "departments" || depts.length);
  const save = useMutation({
    mutationFn: (status: "draft" | "published") => write({ title: title.trim(), message: message.trim(), ...target, pinned, sendLine: published ? !!current.sendLine : status === "published" && sendLine, status }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "announcements"] }); await queryClient.invalidateQueries({ queryKey: ["announcements"] }); navigate("/admin/announcements", { replace: true }); },
  });
  return (
    <Page title={current ? "แก้ไขประกาศ" : "เขียนประกาศ"} back="/admin/announcements">
      <TextInput label="หัวข้อ" value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextArea label="ข้อความ" value={message} onChange={(e) => setMessage(e.target.value)} />
      <Field label="ส่งถึง">
        <Chips wrap>
          {([["all", "ทุกคน"], ["participants", "ลูกค่าย"], ["staff", "Staff"], ["groups", "เลือกกลุ่ม"], ["departments", "เลือกฝ่าย"]] as const).map(([k, l]) => <Chip key={k} on={audience === k} onClick={() => setAudience(k)}>{l}</Chip>)}
        </Chips>
      </Field>
      {audience === "groups" && <Chips wrap>{(groups.data ?? []).map((g) => { const id = g.group?.id ?? ""; return <Chip key={id} on={groupIds.includes(id)} onClick={() => setGroupIds(groupIds.includes(id) ? groupIds.filter((x) => x !== id) : [...groupIds, id])}>{g.group?.name}</Chip>; })}</Chips>}
      {audience === "departments" && <Chips wrap>{DEPTS.map((d) => <Chip key={d} on={depts.includes(d)} onClick={() => setDepts(depts.includes(d) ? depts.filter((x) => x !== d) : [...depts, d])}>{DEPARTMENT_LABEL[d]}</Chip>)}</Chips>}
      <List>
        {!published && <Row title="ส่งแจ้งเตือนผ่าน LINE OA" sub="ส่งเฉพาะเมื่อเผยแพร่" trail={<Toggle label="ส่ง LINE" checked={sendLine} onChange={setSendLine} />} />}
        <Row title="ปักหมุดไว้บนสุด" trail={<Toggle label="ปักหมุด" checked={pinned} onChange={setPinned} />} />
      </List>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      {sendLine && <p role="status">{recipients.error ? "ตรวจสอบผู้รับไม่ได้" : !recipients.data ? "กำลังนับผู้รับ…" : !recipients.data.enabled ? "ยังไม่ได้ตั้งค่า LINE OA" : `บัญชีที่เข้าเงื่อนไข ${recipients.data.count} คน · จำนวนที่ได้รับจริงขึ้นอยู่กับการเพิ่มเพื่อนและการบล็อก OA`}</p>}
      <Button loading={save.isPending && save.variables === "published"} disabled={!valid || !canSend || readOnly || save.isPending} onClick={() => { if (!sendLine || window.confirm(`ยืนยันเผยแพร่และส่ง LINE ถึงกลุ่มเป้าหมายประมาณ ${recipients.data?.count} คน?`)) save.mutate("published"); }}>{published ? "บันทึกการแก้ไข" : "เผยแพร่ประกาศ"}</Button>
      {!valid && <small>กรุณาใส่หัวข้อ ข้อความ และเลือกผู้รับก่อนเผยแพร่</small>}
      {!published && <Button variant="secondary" loading={save.isPending && save.variables === "draft"} disabled={!title.trim() || readOnly || save.isPending} onClick={() => save.mutate("draft")}>บันทึกฉบับร่าง</Button>}
    </Page>
  );
}
