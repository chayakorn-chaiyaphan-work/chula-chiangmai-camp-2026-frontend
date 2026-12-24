import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { DepartmentPlans } from "./DepartmentPlans";
import { MapGallery } from "./MapGallery";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { inPreview } from "../../api/preview";
import { DEPARTMENT_LABEL, type Department, type MainActivity } from "../../api/types";
import { PhoneLink } from "../../components/PhoneLink";
import { Async, Badge, Button, Card, Chip, Chips, List, Note, Row, Sheet } from "../../components/ui";
import { useReadOnly } from "../../layouts/Shell";
import { formatDate, formatRemaining, formatTime } from "../../lib/time";

function DepartmentContacts({ department }: { department: Department }) {
  const [person, setPerson] = useState("");
  const staff = useQuery({
    queryKey: ["directory", "schedule", department],
    queryFn: ({ signal }) => endpoints.directory({ type: "staff", department }, signal),
  });
  const detail = useQuery({
    queryKey: ["directory", "staff", person],
    queryFn: ({ signal }) => endpoints.staffDetail(person, signal),
    enabled: Boolean(person),
    gcTime: 0,
  });
  return <Async query={staff}>{({ items }) => items?.length ? (
    <List>{items.map(p => (
      <Row key={p.id} title={p.nickname || p.name}
        onClick={() => setPerson(person === p.id ? "" : p.id ?? "")}
        trail={person === p.id ? "ซ่อน" : "ดูเบอร์"} />
    ))}
    {person && <Card pad><Async query={detail}>{p => <>
      <p>{items.find(i => i.id === person)?.nickname || p.firstName}</p>
      {p.phone ? <PhoneLink variant="number" phone={p.phone} /> : "ยังไม่มีเบอร์ติดต่อ"}
    </>}</Async></Card>}
    </List>
  ) : <Note>ไม่พบทีมงานในฝ่ายนี้</Note>}</Async>;
}

interface Props {
  activity: MainActivity;
  departments?: Department[];
  next?: MainActivity;
  now: number;
  admin: boolean;
  onNext: () => void;
  onClose: () => void;
}

export function ScheduleDetailSheet({ activity: a, departments, next, now, admin, onNext, onClose }: Props) {
  const [department, choose] = useState<Department>();
  const [confirm, setConfirm] = useState(false);
  const readOnly = useReadOnly();
  const editable = admin && !readOnly && !inPreview() && !!a.id;
  const cache = useQueryClient();
  const maps = useQuery({ queryKey: ["camp-map", admin ? "admin" : "staff", inPreview()], queryFn: ({ signal }) => endpoints.campMap(signal) });
  const plans = maps.data?.items.filter(item => item.category === "activity" && a.id && item.activityIds?.includes(a.id)) ?? [];
  const cancel = useMutation({
    mutationFn: () => endpoints.admin.deleteActivity(a.id!),
    onSuccess: () => {
      onClose();
      return cache.invalidateQueries({ predicate: q => q.queryKey.includes("schedule") || q.queryKey.includes("home") });
    },
  });
  const start = Date.parse(a.startsAt ?? "");
  const end = Date.parse(a.endsAt ?? "");
  const status = a.status === "draft" ? "ฉบับร่าง" : now < start ? "เริ่ม" + formatRemaining(a.startsAt, now)
    : !a.endsAt ? "ไม่ระบุเวลาจบ" : now < end ? "กำลังดำเนินการ · เหลือ" + formatRemaining(a.endsAt, now) : "จบแล้ว";
  return <Sheet open title="รายละเอียดกิจกรรม" onClose={onClose}>
    <div><Badge tone="dark">{status}</Badge></div>
    <h3>{a.name}</h3>
    <p>{a.campDay === 0 ? "วันซ้อม" : "วันที่ " + a.campDay} · {formatDate(a.startsAt)} · {formatTime(a.startsAt)}{a.endsAt && " – " + formatTime(a.endsAt)}</p>
    <DepartmentPlans activity={a} departments={departments} />
    {a.location && <p>สถานที่ · {a.location}</p>}
    {a.targetEnd && <Note>เป้าหมายเวลา · {a.targetEnd}</Note>}
    {a.support && <p>ทีมสนับสนุน · {a.support}</p>}
    {plans.length > 0 && <><h4>แผนผังกิจกรรม ({plans.length})</h4><MapGallery images={plans} /></>}
    {!!a.responsibleDepartments?.length && <>
      <h4>ฝ่ายรับผิดชอบ</h4>
      <Chips wrap>{a.responsibleDepartments.map(d => <Chip key={d} on={department === d}
        onClick={() => choose(department === d ? undefined : d)}>{DEPARTMENT_LABEL[d] ?? d}</Chip>)}</Chips>
      {department && <DepartmentContacts key={department} department={department} />}
    </>}
    {a.staffNotes && <Card pad><h4>รายละเอียดและหมายเหตุ</h4>
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{a.staffNotes}</p></Card>}
    {next && <><h4>กิจกรรมถัดไป</h4><List><Row title={next.name}
      sub={formatDate(next.startsAt) + " · " + formatTime(next.startsAt)} onClick={onNext} chevron /></List></>}
    {editable && (confirm ? <>
      <Note tone="danger">ยืนยันยกเลิก “{a.name}” และนำออกจากตาราง?</Note>
      {cancel.isError && <Note tone="danger">ยกเลิกไม่สำเร็จ กรุณาลองใหม่</Note>}
      <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>ยืนยันยกเลิกกิจกรรม</Button>
      <Button variant="ghost" disabled={cancel.isPending} onClick={() => setConfirm(false)}>กลับ</Button>
    </> : <>
      <Link className="button button--primary" to={`/admin/activities/main/${a.id}`}>แก้ไขกิจกรรม</Link>
      <Button variant="ghost" className="danger-text" onClick={() => setConfirm(true)}>ยกเลิกกิจกรรม</Button>
    </>)}
  </Sheet>;
}
