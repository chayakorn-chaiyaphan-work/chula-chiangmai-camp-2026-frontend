import { ExcelDownload } from "../../components/ReportTools";
import { groupMentors, mentorNames } from "../../lib/groupMentors";
import { adminGroupsQuery } from "../../api/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, FileSpreadsheet, Trophy, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import type { DirectoryItem, ImportPreview, ImportType } from "../../api/types";
import { Alert, Async, Button, Card, IconTile, List, Pill, Row, SectionTitle, Segmented, Sheet, Stat, StatsGrid, TextInput, Toggle } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { PersonRow } from "../shared/people";

/** 4.17 */
export function PeoplePage() {
  const groups = useQuery(adminGroupsQuery);
  const staff = useQuery({ queryKey: ["admin", "users", "staff-count"], queryFn: ({ signal }) => endpoints.admin.users({ type: "staff" }, signal) });
  const readOnly = useReadOnly();
  const [adding, setAdding] = useState(false);
  const participants = (groups.data ?? []).reduce((s, g) => s + (g.participantCount ?? 0), 0);
  return (
    <Page title="คนและกลุ่ม" back="/admin/manage">
      <StatsGrid>
        <Stat value={participants} label="ลูกค่าย" />
        <Stat value={staff.data?.length ?? "-"} label="staff" />
        <Stat value={groups.data?.length ?? "-"} label="กลุ่ม" />
      </StatsGrid>
      <List><Row lead={<IconTile><FileSpreadsheet size={18} /></IconTile>} title="นำเข้าข้อมูลจาก Excel" sub="ลูกค่าย / staff / ผลคณะ" to="/admin/import" /></List>
      <SectionTitle title="กลุ่ม" action={<span className="muted" style={{ fontSize: 12 }}>พี่กลุ่มไม่เกิน 3 คนต่อกลุ่ม</span>} />
      <Async query={groups}>
        {(list) => (
          <List>
            {list.map((g) => <Row key={g.group?.id} title={g.group?.name} sub={`${mentorNames(g)} · น้อง ${g.participantCount ?? 0} คน`} to={`/admin/people/${g.group?.id}`} />)}
          </List>
        )}
      </Async>
      {!readOnly && <Button variant="secondary" onClick={() => setAdding(true)}>+ เพิ่มกลุ่ม</Button>}
      {adding && <AddGroupSheet open onClose={() => setAdding(false)} />}
    </Page>
  );
}

function AddGroupSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const save = useMutation({ mutationFn: () => endpoints.admin.createGroup({ code: code.trim(), name: name.trim() }), onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["admin", "groups"] }); onClose(); } });
  return (
    <Sheet open={open} onClose={onClose} title="เพิ่มกลุ่ม">
      <TextInput label="รหัสกลุ่ม" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="เช่น GREEN-02" />
      <TextInput label="ชื่อกลุ่ม" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น กลุ่มดอยสุเทพ" />
      {save.error && <Alert>{errorMessage(save.error)}</Alert>}
      <Button loading={save.isPending} disabled={!code.trim() || !name.trim()} onClick={() => save.mutate()}>เพิ่มกลุ่ม</Button>
    </Sheet>
  );
}

/** 4.18 */
export function GroupDetailPage() {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const { pathname } = useLocation();
  const from = pathname.startsWith("/admin/groups/") ? "groups" : "people";
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const query = useQuery({ queryKey: ["admin", "group", id], queryFn: ({ signal }) => endpoints.admin.group(id, signal) });
  const mentors = query.data ? groupMentors(query.data) : [];
  const groups = useQuery(adminGroupsQuery);
  const staff = useQuery({ queryKey: ["admin", "users", "group-staff"], queryFn: ({ signal }) => endpoints.admin.users({ type: "staff", department: "GROUP" }, signal) });
  const [moving, setMoving] = useState<DirectoryItem | null>(null);
  const [replaceId, setReplaceId] = useState<string>();
  const [mentorOpen, setMentorOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["admin","users"] }), queryClient.invalidateQueries({queryKey:["directory"]}),queryClient.invalidateQueries({ queryKey: ["admin", "group"] }), queryClient.invalidateQueries({ queryKey: ["admin", "groups"] })]);
  const remove = useMutation({
    mutationFn: () => endpoints.admin.deleteGroup(id),
    onSuccess: async () => {
      navigate("/admin/" + from, { replace: true });
      await Promise.all(["groups", "scoreboard", "directory", "users", "home", "dashboard"].map(key =>
        queryClient.invalidateQueries({ predicate: q => q.queryKey.includes(key) })));
      queryClient.removeQueries({ queryKey: ["admin", "group", id], exact: true });
    },
  });
  const setMentor = useMutation({ mutationFn: (userId: string) => endpoints.admin.setMentor(id, userId, replaceId), onSuccess: async () => { await refresh(); setMentorOpen(false); } });
  const move = useMutation({ mutationFn: (groupId: string) => endpoints.admin.moveParticipant(moving!.id!, groupId), onSuccess: async () => { await refresh(); setMoving(null); } });
  const [name, setName] = useState("");
  const rename = useMutation({ mutationFn: () => endpoints.admin.updateGroup(id, { name: name.trim() }), onSuccess: async () => { await refresh(); setRenaming(false); } });

  return (
    <Page title={query.data?.group?.name ?? "รายละเอียดกลุ่ม"} back="/admin/people">
      <Async query={query}>
        {(g) => (
          <>
            <Card pad>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ flex: "1 1 100%", fontSize: 16 }}>อันดับ {g.rank} · {g.totalScore} คะแนน</strong>
                {!readOnly && <Link className="pill" to={`/admin/scores/adjust?groupId=${id}`}><Trophy size={14} aria-hidden="true" /> ปรับคะแนน</Link>}
                {!readOnly && <Pill onClick={() => { setName(g.group?.name ?? ""); setRenaming(true); }}>แก้ชื่อกลุ่ม</Pill>}
                {!readOnly && <Pill danger onClick={() => { remove.reset(); setDeleting(true); }}>ลบกลุ่ม</Pill>}
              </div>
              <span className="muted" style={{ fontSize: 12 }}>น้อง {g.participantCount} คน · อยู่ในค่าย {g.inCampCount} · รหัสกลุ่ม {g.group?.code}</span>
            </Card>
            <SectionTitle title={`พี่กลุ่ม (${mentors.length})`} action={
              !readOnly && mentors.length < 3 && <Pill onClick={() => { setReplaceId(undefined); setMentorOpen(true); }}>เพิ่มพี่กลุ่ม</Pill>
            } />
            {mentors.length ? (
              <List>
                {mentors.map(m => (
                  <div key={m.id} style={{display:"flex",alignItems:"center"}}><div style={{flex:1,minWidth:0}}><PersonRow item={m} to={m.id && !readOnly ? `/admin/staff/${m.id}/edit?from=${from}&group=${id}` : undefined} /></div>
                  {!readOnly && m.id && <Pill style={{ marginRight: 12 }} onClick={() => { setReplaceId(m.id); setMentorOpen(true); }}>เปลี่ยน</Pill>}</div>
                ))}
              </List>
            ) : <p className="muted">ยังไม่มีพี่กลุ่ม</p>}
            <SectionTitle title={`น้องในกลุ่ม (${g.members?.length ?? 0})`} />
            <List>
              {(g.members ?? []).map((m) => (
                <div key={m.id} style={{ display: "flex", alignItems: "center" }}>
                  <div style={{ flex: 1, minWidth: 0 }}><PersonRow item={m} to={`/admin/participants/${m.id}/edit?from=${from}&group=${id}`} /></div>
                  {!readOnly && <Pill onClick={() => setMoving(m)} style={{ marginRight: 12 }}>ย้ายกลุ่ม</Pill>}
                </div>
              ))}
            </List>
          </>
        )}
      </Async>
      <Sheet open={deleting} onClose={() => !remove.isPending && setDeleting(false)} title="ลบกลุ่มนี้?">
        <strong>{query.data?.group?.name} · {query.data?.group?.code}</strong>
        {query.data?.participantCount ? <Alert>กรุณาย้ายลูกค่ายทั้ง {query.data.participantCount} คนออกก่อนลบกลุ่ม</Alert> : (
          <>
            <p>การลบย้อนกลับไม่ได้ ระบบจะปลดพี่กลุ่มออกจากกลุ่มนี้และเก็บบัญชีไว้ทั้งหมด</p>
            {mentors.length > 0 && <p>พี่กลุ่มที่ดูแลอยู่ ได้แก่ {mentorNames(query.data!)}</p>}
            {remove.error && <Alert>{errorMessage(remove.error)}</Alert>}
            <Button variant="danger" disabled={!query.data || readOnly} loading={remove.isPending} onClick={() => remove.mutate()}>ยืนยันลบกลุ่ม</Button>
          </>
        )}
        <Button variant="secondary" disabled={remove.isPending} onClick={() => setDeleting(false)}>ยกเลิก</Button>
      </Sheet>
      <Sheet open={mentorOpen} onClose={() => setMentorOpen(false)} title="เลือกพี่กลุ่ม">
        {setMentor.error && <Alert>{errorMessage(setMentor.error)}</Alert>}
        <List>
          {(staff.data ?? []).filter(u => !u.suspended && u.group?.id !== id && u.departments?.includes("GROUP")).map((u) => <Row key={u.id} title={u.name} sub={u.group ? `ดูแล${u.group.name}อยู่` : "ยังไม่ได้ดูแลกลุ่ม"} onClick={() => u.id && !setMentor.isPending && window.confirm((replaceId && u.group ? "สลับพี่กลุ่มกับ " : "ยืนยันเลือก ") + u.name + (u.group ? " จาก" + u.group.name : "") + "?") && setMentor.mutate(u.id)} />)}
        </List>
      </Sheet>
      <Sheet open={Boolean(moving)} onClose={() => setMoving(null)} title={`ย้ายน้อง${moving?.nickname ?? ""}ไปกลุ่ม`}>
        {move.error && <Alert>{errorMessage(move.error)}</Alert>}
        <List>
          {(groups.data ?? []).filter((x) => x.group?.id !== id).map((x) => <Row key={x.group?.id} title={x.group?.name} sub={`น้อง ${x.participantCount} คน`} onClick={() => x.group?.id && !move.isPending && window.confirm(`ยืนยันย้ายไป${x.group.name}?`) && move.mutate(x.group.id)} />)}
        </List>
      </Sheet>
      <Sheet open={renaming} onClose={() => setRenaming(false)} title="แก้ชื่อกลุ่ม">
        <TextInput label="ชื่อกลุ่ม" value={name} onChange={(e) => setName(e.target.value)} />
        {rename.error && <Alert>{errorMessage(rename.error)}</Alert>}
        <Button loading={rename.isPending} disabled={!name.trim()} onClick={() => rename.mutate()}>บันทึก</Button>
      </Sheet>
    </Page>
  );
}

const IMPORT_LABEL: Record<ImportType, string> = { participants: "ลูกค่าย", staff: "Staff", faculty_results: "ผลคณะ", groups: "กลุ่ม" };

/** 4.19 — preview first, then commit only the valid rows. */
export function ImportPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const readOnly = useReadOnly();
  const [type, setType] = useState<ImportType>((params.get("type") as ImportType) || "participants");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [generateCodes, setGenerateCodes] = useState(true);
  const check = useMutation({ mutationFn: (f: File) => endpoints.admin.importPreview(type, f), onSuccess: setPreview });
  const commit = useMutation({ mutationFn: () => endpoints.admin.importCommit(preview!.importId!, generateCodes), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }) });
  const reset = () => { setFile(null); setPreview(null); check.reset(); commit.reset(); };
  const ok = (preview?.total ?? 0) - (preview?.errors?.length ?? 0);

  return (
    <Page title="นำเข้าข้อมูล" back="/admin/people">
      <Segmented label="ประเภทข้อมูล" value={type} onChange={(v) => { if (check.isPending || commit.isPending) return; setType(v); reset(); }} options={(Object.keys(IMPORT_LABEL) as ImportType[]).map((k) => ({ value: k, label: IMPORT_LABEL[k] }))} />
      <List>
        <Row lead={<IconTile><FileSpreadsheet size={18} /></IconTile>} title="1. ดาวน์โหลดแม่แบบ" sub="ใช้คอลัมน์ตามแม่แบบเท่านั้น" trail={<ExcelDownload key={type} name={type+"-template"} url={endpoints.admin.importTemplateUrl(type)} />} />
      </List>
      <label className="dropzone">
        <FileSpreadsheet size={28} className="accent-text" aria-hidden="true" />
        <strong>{file ? file.name : "2. แตะเพื่อเลือกไฟล์ Excel หรือ CSV"}</strong>
        <span className="muted" style={{ fontSize: 12 }}>{file ? `${Math.ceil(file.size / 1024)} KB · แตะเพื่อเปลี่ยนไฟล์` : ".xlsx หรือ .csv (UTF-8)"}</span>
        <p className="muted">ใช้หัวคอลัมน์ตามลำดับนี้ แถวละหนึ่งรายการ เก็บเบอร์โทรเป็นข้อความเพื่อรักษาเลข 0 นำหน้า</p>
        <code style={{overflowWrap:"anywhere"}}>{type === "groups" ? "code, name, color" : type === "faculty_results" ? "code, faculty1, faculty2, faculty3" : "code, firstName, lastName, nickname, phone, emergencyContactName, emergencyContactPhone, religion, dietType, foodAllergies, medicalConditions, drugAllergies, groupCode, " + (type === "staff" ? "faculty, academicYear, departments" : "school, grade")}</code>
        <input type="file" disabled={check.isPending || commit.isPending} accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPreview(null); commit.reset(); check.mutate(f); } e.target.value = ""; }} />
      </label>
      {check.isPending && <p className="muted">กำลังตรวจไฟล์…</p>}
      {check.error && <Alert>{errorMessage(check.error)}</Alert>}
      {preview && (
        <>
          <SectionTitle title="3. ตรวจผลก่อนนำเข้า" />
          <List>
            <Row lead={<IconTile><CircleCheck size={18} /></IconTile>} title={`พร้อมนำเข้า ${ok} แถว`} sub={`ใหม่ ${preview.toCreate ?? 0} · อัปเดตข้อมูลเดิม ${preview.toUpdate ?? 0}`} />
            {(preview.errors ?? []).map((e, i) => <Row key={i} lead={<IconTile tone="danger"><TriangleAlert size={18} /></IconTile>} title={`แถว ${e.row}: ${e.message}`} sub={`${e.field ? `ช่อง ${e.field} · ` : ""}จะข้ามแถวนี้`} />)}
          </List>
          {type !== "faculty_results" && type !== "groups" && (
            <List><Row title="สร้างรหัสประจำตัวให้คนใหม่อัตโนมัติ" sub={type === "staff" ? "ใช้รหัสว่างถัดไปตั้งแต่ P001 ถึง P999" : "ใช้รหัสว่างถัดไปตั้งแต่ N001 ถึง N999"} trail={<Toggle label="สร้างรหัสอัตโนมัติ" checked={generateCodes} onChange={setGenerateCodes} />} /></List>
          )}
          {commit.error && <Alert>{errorMessage(commit.error)}</Alert>}
          {commit.data ? (
            commit.data.imported != null ? <Alert ok>นำเข้าแล้ว {commit.data.imported} รายการ</Alert> : <Alert ok>นำเข้าแล้ว · ใหม่ {commit.data.created ?? 0} · อัปเดต {commit.data.updated ?? 0} · ข้าม {commit.data.skipped ?? 0}</Alert>
          ) : (
            <Button loading={commit.isPending} disabled={!ok || readOnly} onClick={() => commit.mutate()}>นำเข้า {ok} แถว</Button>
          )}
          <Button variant="secondary" onClick={reset}>แก้ไฟล์แล้วอัปโหลดใหม่</Button>
        </>
      )}
    </Page>
  );
}
