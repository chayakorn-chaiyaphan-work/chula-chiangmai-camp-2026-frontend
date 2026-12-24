import { RoomCard } from "../../components/MyRoom";
import type { Me } from "../../api/types";
import { useSearch } from "../../lib/useSearch";
import { validPhone } from "../../lib/phone";
import { PhoneInput } from "../../components/PhoneInput";
import { mentorNames } from "../../lib/groupMentors";
import { adminGroupsQuery } from "../../api/queries";
import { DepartmentFilter } from "../../components/RosterFilters";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, KeyRound, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { AdminUser, Department, PersonalInfoInput, SubjectType } from "../../api/types";
import { DEPARTMENT_LABEL } from "../../api/types";
import { Alert, Async, Avatar, Badge, Button, Chip, ChipSep, Chips, EmptyState, Field, FieldPair, List, Note, Pill, ProfileHeader, Row, SearchInput, Segmented, SelectInput, Sheet, Skeletons, TextInput, Toggle } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

const DEPTS = Object.keys(DEPARTMENT_LABEL) as Department[];
type Filter = "all" | "admin" | "unlinked" | "suspended";

/** 4.20 */
export function AccountsPage() {
  const [type, setType] = useState<SubjectType>("staff");
  const [department, setDepartment] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const deferred = useSearch(q);
  const [adding, setAdding] = useState(false);
  const query = useQuery({ queryKey: ["admin", "users", type, department, filter, deferred], queryFn: ({ signal }) => endpoints.admin.users({ type, department: (department || undefined) as Department | undefined, filter, q: deferred || undefined }, signal) });
  const roleBadge = (u: AdminUser) => (u.suspended ? <Badge tone="danger">ระงับ</Badge> : u.role === "admin" ? <Badge tone="pink">Admin</Badge> : <Badge tone="muted">{u.role === "staff" ? "Staff" : "ลูกค่าย"}</Badge>);
  return (
    <Page title="บัญชีและสิทธิ์" back="/admin/manage">
      <Segmented label="ประเภทบัญชี" value={type} onChange={(v) => { setType(v); setDepartment(""); }} options={[{ value: "staff", label: "Staff" }, { value: "participant", label: "ลูกค่าย" }]} />
      <SearchInput value={q} onChange={setQ} placeholder={type === "staff" ? "ค้นหาชื่อพี่ หรือฝ่าย" : "ค้นหาชื่อน้อง"} />
      <Chips>
        {type === "staff" && <><DepartmentFilter value={department} onChange={setDepartment} /><ChipSep /></>}
        {([["all", "ทั้งหมด"], ["admin", "Admin"], ["unlinked", "ยังไม่ผูก LINE"], ["suspended", "ระงับ"]] as const).filter(([k]) => type === "staff" || k !== "admin").map(([k, l]) => <Chip key={k} on={filter === k} onClick={() => setFilter(k)}>{l}</Chip>)}
      </Chips>
      <Async query={query}>
        {(list) => list.length ? (
          <List>
            {list.map((u) => (
              <Row
                key={u.id}
                lead={<Avatar src={u.pictureUrl} name={u.name} size="small" tone={type === "participant" ? "pink" : undefined} />}
                title={u.name}
                sub={<>{[(u.departments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(" + "), u.group?.name].filter(Boolean).join(" · ")} · <span className={u.lineLinked ? undefined : "danger-text"}>{u.lineLinked ? "LINE ผูกแล้ว" : "ยังไม่ผูก LINE"}</span></>}
                trail={roleBadge(u)}
                to={type === "staff" ? `/admin/accounts/${u.id}` : `/admin/participants/${u.id}/edit`}
              />
            ))}
          </List>
        ) : <EmptyState title="ไม่พบบัญชีตามตัวกรองนี้" />}
      </Async>
      {type === "staff" && <Button icon={<Plus size={20} />} onClick={() => setAdding(true)}>เพิ่ม staff</Button>}
      <AddStaffSheet open={adding} onClose={() => setAdding(false)} />
    </Page>
  );
}

function AddStaffSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [depts, setDepts] = useState<Department[]>([]);
  const save = useMutation({
    mutationFn: () => endpoints.admin.createStaff({ firstName: firstName.trim(), lastName: lastName.trim(), nickname: nickname.trim(), phone: phone.trim(), departments: depts, role: "staff" }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "users"] }); onClose(); },
  });
  return (
    <Sheet open={open} onClose={onClose} title="เพิ่ม staff">
      <FieldPair><TextInput label="ชื่อ" value={firstName} onChange={(e) => setFirstName(e.target.value)} /><TextInput label="นามสกุล" value={lastName} onChange={(e) => setLastName(e.target.value)} /></FieldPair>
      <FieldPair><TextInput label="ชื่อเล่น" value={nickname} onChange={(e) => setNickname(e.target.value)} /><PhoneInput label="เบอร์โทร" value={phone} onChange={(e) => setPhone(e.target.value)} /></FieldPair>
      <Field label="ฝ่าย"><Chips wrap>{DEPTS.map((d) => <Chip key={d} on={depts.includes(d)} onClick={() => setDepts(depts.includes(d) ? depts.filter((x) => x !== d) : [...depts, d])}>{DEPARTMENT_LABEL[d]}</Chip>)}</Chips></Field>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={!firstName.trim() || !depts.length || !validPhone(phone)} onClick={() => save.mutate()}>เพิ่ม staff</Button>
    </Sheet>
  );
}

/** 4.21 */
export function AccountEditPage() {
  const { userId = "" } = useParams();
  const users = useQuery({ queryKey: ["admin", "users", "staff", "", "all", ""], queryFn: ({ signal }) => endpoints.admin.users({ type: "staff", filter: "all" }, signal) });
  const user = users.data?.find((u) => u.id === userId);
  if (users.isPending) return <Page title="แก้ไขบัญชี" back="/admin/accounts"><Skeletons /></Page>;
  if (!user) return <Page title="แก้ไขบัญชี" back="/admin/accounts"><Alert>ไม่พบบัญชีนี้</Alert></Page>;
  return <AccountForm key={user.id} user={user} />;
}

function AccountForm({ user }: { user: AdminUser }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const readOnly = useReadOnly();
  const groups = useQuery(adminGroupsQuery);
  const [role, setRole] = useState<"staff" | "admin">(user.role === "admin" ? "admin" : "staff");
  const [depts, setDepts] = useState<Department[]>(user.departments ?? []);
  const [groupId, setGroupId] = useState(user.group?.id ?? "");
  const [suspended, setSuspended] = useState(Boolean(user.suspended));
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const save = useMutation({
    mutationFn: () => endpoints.admin.updateUser(user.id!, { role, departments: depts, groupId: depts.includes("GROUP") ? groupId || null : null, suspended }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "users"] }); navigate("/admin/accounts"); },
  });
  const unlink = useMutation({ mutationFn: () => endpoints.admin.unlinkLine(user.id!), onSuccess: async () => { setUnlinkOpen(false); await queryClient.invalidateQueries({ queryKey: ["admin", "users"] }); } });
  return (
    <Page title="แก้ไขบัญชี" back="/admin/accounts">
      <div className="card card--pad"><ProfileHeader><Avatar src={user.pictureUrl} name={user.name} size="large" /><div><h2>{user.name}</h2><p className="muted" style={{ fontSize: 13 }}>{(user.departments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(" + ")}</p></div></ProfileHeader></div>
      <Field label="บทบาท"><Segmented label="บทบาท" value={role} onChange={setRole} options={[{ value: "staff", label: "Staff" }, { value: "admin", label: "Admin" }]} /></Field>
      <Field label="ฝ่าย (เลือกได้หลายฝ่าย)"><Chips wrap>{DEPTS.map((d) => <Chip key={d} on={depts.includes(d)} onClick={() => setDepts(depts.includes(d) ? depts.filter((x) => x !== d) : [...depts, d])}>{DEPARTMENT_LABEL[d]}</Chip>)}</Chips></Field>
      {depts.includes("GROUP") && <SelectInput label="กลุ่มที่ดูแล (ฝ่ายกลุ่ม)" value={groupId} onChange={(e) => setGroupId(e.target.value)} options={[{ value: "", label: "ยังไม่กำหนด" }, ...(groups.data ?? []).map((g) => ({ value: g.group?.id ?? "", label: `${g.group?.name} (${mentorNames(g)})` }))]} />}
      <List>
        <Row title="บัญชี LINE" sub={user.lineLinked ? `ผูกแล้ว · ${user.lineDisplayName ?? ""}` : "ยังไม่ผูก"} trail={user.lineLinked && !readOnly ? <Pill danger onClick={() => setUnlinkOpen(true)}>ปลดผูก</Pill> : undefined} />
        <Row title="ระงับบัญชี" sub="เข้าแอปไม่ได้จนกว่าจะเปิดอีกครั้ง" trail={<Toggle label="ระงับบัญชี" checked={suspended} onChange={setSuspended} disabled={readOnly} />} />
      </List>
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={!depts.length || readOnly} onClick={() => save.mutate()}>บันทึก</Button>
      <Note icon={<Clock size={16} />}>ทุกการเปลี่ยนสิทธิ์ถูกบันทึกใน log</Note>
      <Sheet open={unlinkOpen} onClose={() => setUnlinkOpen(false)} title="ปลดผูกบัญชี LINE?">
        <p>{user.name} จะต้องยืนยันตัวตนใหม่ครั้งถัดไปที่เปิดแอป</p>
        {unlink.error && <Alert>{errorMessage(unlink.error)}</Alert>}
        <Button variant="danger" loading={unlink.isPending} onClick={() => unlink.mutate()}>ปลดผูก</Button>
      </Sheet>
    </Page>
  );
}

type Kind = "participant" | "staff";

/** 4.23 (participant) and staff edit — admin only. */
export function PersonEditPage({ kind }: { kind: Kind }) {
  const [params] = useSearchParams();
  const from = params.get("from");
  const group = params.get("group");
  const back = group && (from === "people" || from === "groups")
    ? `/admin/${from}/${encodeURIComponent(group)}` : "/admin/directory";
  const { id = "" } = useParams();
  const query = useQuery<PersonalInfoInput & Record<string, unknown>>({
    queryKey: ["admin", kind, id],
    queryFn: async ({ signal }) => (kind === "participant" ? await endpoints.admin.participant(id, signal) : await endpoints.admin.staff(id, signal)) as PersonalInfoInput & Record<string, unknown>,
  });
  return (
    <Page title={kind === "participant" ? "แก้ไขข้อมูลน้อง" : "แก้ไขข้อมูล staff"} back={back}>
      {query.isPending ? <Skeletons /> : query.error || !query.data ? <Alert>{errorMessage(query.error)}</Alert> : <PersonForm key={id} kind={kind} id={id} data={query.data} />}
    </Page>
  );
}

function PersonForm({ kind, id, data }: { kind: Kind; id: string; data: PersonalInfoInput & Record<string, unknown> & { room?: Me["room"]; pictureUrl?: string } }) {
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const [form, setForm] = useState<PersonalInfoInput>({
    firstName: data.firstName, lastName: data.lastName, nickname: data.nickname, phone: data.phone, emergencyContactName: data.emergencyContactName,
    emergencyContactPhone: data.emergencyContactPhone, religion: data.religion, dietType: data.dietType ?? "none", foodAllergies: data.foodAllergies,
    medicalConditions: data.medicalConditions, drugAllergies: data.drugAllergies, school: data.school as string | undefined, grade: data.grade as string | undefined,
    faculty: data.faculty as string | undefined, academicYear: data.academicYear,
  });
  const [code, setCode] = useState((data.camperCode as string | undefined) ?? (data.staffCode as string | undefined));
  const [confirm, setConfirm] = useState<"" | "code" | { userId: string }>("");
  const set = (k: keyof PersonalInfoInput) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const save = useMutation({
    mutationFn: () => (kind === "participant" ? endpoints.admin.updateParticipant(id, form) : endpoints.admin.updateStaff(id, form)),
    onSuccess: () => Promise.all([
      ["admin", kind, id], ["admin", "group"], ["admin", "groups"], ["admin", "users"], ["directory"],
    ].map(queryKey => queryClient.invalidateQueries({ queryKey }))),
  });
  const regen = useMutation({ mutationFn: () => endpoints.admin.regenerateCode(id), onSuccess: (r) => { setCode(r.camperCode); setConfirm(""); } });
  const linkedUserId = typeof data.linkedUserId === "string" ? data.linkedUserId : undefined;
  const unlink = useMutation({
    mutationFn: endpoints.admin.unlinkLine,
    onSuccess: async () => {
      setConfirm("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", kind, id] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
      ]);
    },
  });
  const group = data.group as { name?: string } | undefined;

  return (
    <>
      <div className="card card--pad"><ProfileHeader><Avatar src={data.pictureUrl} name={form.nickname || form.firstName} size="large" tone={kind === "participant" ? "pink" : undefined} /><div><h2>{kind === "participant" ? "น้อง" : "พี่"}{form.nickname} · {form.firstName}</h2><p className="muted" style={{ fontSize: 13 }}>{[group?.name, form.school, form.grade].filter(Boolean).join(" · ")}</p></div></ProfileHeader></div>
      <RoomCard room={data.room} />
      {kind === "participant" && (
        <List>
          <Row lead={<KeyRound size={18} className="accent-text" />} title={`รหัสประจำตัว ${code ?? "-"}`} sub="ใช้ยืนยันตัวตนและเช็คชื่อ" trail={!readOnly ? <Pill onClick={() => setConfirm("code")}>ออกรหัสใหม่</Pill> : undefined} />
          <Row title="บัญชี LINE" sub={data.lineLinkedAt ? `ผูกแล้ว · ${formatWhen(data.lineLinkedAt as string)}` : "ยังไม่ผูก"} trail={data.lineLinkedAt && linkedUserId && !readOnly ? <Pill danger onClick={() => { unlink.reset(); setConfirm({ userId: linkedUserId }); }}>ปลดผูก</Pill> : undefined} />
        </List>
      )}
      <FieldPair><TextInput label="ชื่อ" value={form.firstName ?? ""} onChange={set("firstName")} /><TextInput label="นามสกุล" value={form.lastName ?? ""} onChange={set("lastName")} /></FieldPair>
      <FieldPair><TextInput label="ชื่อเล่น" value={form.nickname ?? ""} onChange={set("nickname")} /><PhoneInput label="เบอร์ติดต่อ" value={form.phone ?? ""} onChange={set("phone")} /></FieldPair>
      {kind === "participant"
        ? <FieldPair><TextInput label="โรงเรียน" value={form.school ?? ""} onChange={set("school")} /><TextInput label="ชั้น" value={form.grade ?? ""} onChange={set("grade")} /></FieldPair>
        : <FieldPair><TextInput label="คณะ" value={form.faculty ?? ""} onChange={set("faculty")} /><SelectInput label="ชั้นปี" value={String(form.academicYear ?? "")} options={[{ value: "", label: "ไม่ระบุ" }, ...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), { value: "บัณฑิต", label: "บัณฑิต" }]} onChange={(e) => setForm({ ...form, academicYear: e.target.value === "บัณฑิต" ? "บัณฑิต" : Number(e.target.value) || undefined })} /></FieldPair>}
      <FieldPair><TextInput label="ผู้ติดต่อฉุกเฉิน" value={form.emergencyContactName ?? ""} onChange={set("emergencyContactName")} /><PhoneInput label="เบอร์ฉุกเฉิน" value={form.emergencyContactPhone ?? ""} onChange={set("emergencyContactPhone")} /></FieldPair>
      <TextInput label="ศาสนา" value={form.religion ?? ""} onChange={set("religion")} />
      <Field label="ข้อจำกัดด้านอาหาร">
        <Chips wrap>{([["none", "ไม่มี"], ["halal", "ฮาลาล"], ["vegetarian", "มังสวิรัติ"], ["jay", "เจ"]] as const).map(([k, l]) => <Chip key={k} on={form.dietType === k} onClick={() => setForm({ ...form, dietType: k })}>{l}</Chip>)}</Chips>
      </Field>
      <TextInput label="อาหารที่แพ้" value={form.foodAllergies ?? ""} onChange={set("foodAllergies")} />
      <TextInput label="โรคประจำตัว" value={form.medicalConditions ?? ""} onChange={set("medicalConditions")} />
      <TextInput label="ยาที่แพ้" value={form.drugAllergies ?? ""} onChange={set("drugAllergies")} />
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      {save.isSuccess && <Alert ok>บันทึกแล้ว</Alert>}
      <Button loading={save.isPending} disabled={readOnly || !validPhone(form.phone) || !validPhone(form.emergencyContactPhone)} onClick={() => save.mutate()}>บันทึกข้อมูล</Button>
      <Note icon={<Clock size={16} />}>ทุกการแก้ไขถูกบันทึกใน log</Note>
      <Sheet open={confirm === "code"} onClose={() => setConfirm("")} title="ออกรหัสใหม่?">
        <p>รหัสเดิม ({code}) จะใช้ไม่ได้ทันที ต้องแจ้งรหัสใหม่ให้น้อง</p>
        {regen.error && <Alert>{errorMessage(regen.error)}</Alert>}
        <Button loading={regen.isPending} onClick={() => regen.mutate()}>ออกรหัสใหม่</Button>
      </Sheet>
      <Sheet open={typeof confirm === "object" && confirm.userId === linkedUserId && !readOnly} onClose={() => setConfirm("")} title="ปลดผูกบัญชี LINE?">
        <p>น้องต้องกรอกรหัสยืนยันตัวตนใหม่ครั้งถัดไป</p>
        {unlink.error && <Alert>{errorMessage(unlink.error)}</Alert>}
        <Button variant="danger" loading={unlink.isPending} onClick={() => typeof confirm === "object" && unlink.mutate(confirm.userId)}>ปลดผูก</Button>
      </Sheet>
    </>
  );
}
