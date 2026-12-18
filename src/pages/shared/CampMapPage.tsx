import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { inPreview } from "../../api/preview";
import { errorMessage } from "../../api/errors";
import type { CampImage, MainActivity, MapCategory } from "../../api/types";
import { useMe } from "../../auth/SessionProvider";
import { Alert, Async, Button, Chip, Chips, EmptyState, Segmented, Sheet, TextArea, TextInput } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatTime } from "../../lib/time";
import { MapGallery } from "./MapGallery";

type Draft = Partial<CampImage> & { file?: File };
const dayLabel = (day?: number) => day === 0 ? "วันซ้อม" : "Day " + day;

function MapEditor({ initial, category, activities, close }: {
  initial: Draft; category: MapCategory; activities: MainActivity[]; close: () => void;
}) {
  const [draft, set] = useState(initial);
  const preview = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!draft.file || !preview.current) return;
    const url = URL.createObjectURL(draft.file);
    preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [draft.file]);
  const [search, filter] = useState("");
  const cache = useQueryClient();
  const ids = draft.activityIds ?? [];
  const save = useMutation({
    mutationFn: async () => {
      const { file, title, location, description, staffOnly, sortOrder } = draft;
      const body = new FormData();
      body.append("metadata", JSON.stringify({ title, location, description, staffOnly, sortOrder, activityIds: ids }));
      if (file) body.append("image", file);
      await endpoints.uploadMap(category, body, draft.id);
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["camp-map"] });
      close();
    },
  });
  const valid = !!draft.title?.trim() && (draft.id || draft.file) && !save.isPending;
  return <Sheet open title={draft.id ? "แก้ไขรูป" : "เพิ่มรูป"} onClose={() => { if (!save.isPending) close(); }}>
    <p>{draft.file?.name ?? draft.title}</p>
    {(draft.file || draft.imageUrl) && <img ref={preview} src={draft.file ? undefined : draft.imageUrl} alt="ภาพตัวอย่างก่อนเผยแพร่" style={{ width: "100%", maxHeight: "28dvh", objectFit: "contain" }} />}
    {draft.id && <label>เปลี่ยนรูป (เว้นว่างเพื่อใช้รูปเดิม)
      <input className="input" type="file" accept="image/png,image/jpeg" onChange={e => set({ ...draft, file: e.target.files?.[0] })} />
    </label>}
    <TextInput label="ชื่อรูป" required maxLength={120} value={draft.title ?? ""} onChange={e => set({ ...draft, title: e.target.value })} />
    <TextInput label="สถานที่" value={draft.location ?? ""} onChange={e => set({ ...draft, location: e.target.value })} />
    <TextArea label="คำอธิบาย" value={draft.description ?? ""} onChange={e => set({ ...draft, description: e.target.value })} />
    <TextInput type="number" label="ลำดับ (เลขน้อยขึ้นก่อน)" min={0} max={99999} value={draft.sortOrder ?? 0} onChange={e => set({ ...draft, sortOrder: Number(e.target.value) })} />
    <Segmented label="ผู้ที่มองเห็นรูปและคำอธิบาย" value={draft.staffOnly ? "staff" : "all"}
      options={[{ value: "staff", label: "เฉพาะทีมงาน" }, { value: "all", label: "ทุกคนในค่าย" }]}
      onChange={v => set({ ...draft, staffOnly: v === "staff" })} />
    {!draft.staffOnly && <p>ลูกค่ายจะเห็นรูป ชื่อ สถานที่ และคำอธิบายนี้</p>}
    {category === "activity" && <>
      <TextInput label={`กิจกรรมที่เกี่ยวข้อง (เลือกแล้ว ${ids.length})`} placeholder="ค้นหากิจกรรม" value={search} onChange={e => filter(e.target.value)} />
      <div className="plan-choices">{activities.filter(a => a.id && (a.status !== "cancelled" || ids.includes(a.id)) && a.name?.toLowerCase().includes(search.toLowerCase())).map(a =>
        <label key={a.id}><input type="checkbox" checked={ids.includes(a.id!)} onChange={e => set({ ...draft, activityIds: e.target.checked ? [...ids, a.id!] : ids.filter(id => id !== a.id) })} />
          {dayLabel(a.campDay)} · {formatTime(a.startsAt)} · {a.name}
        </label>)}</div>
    </>}
    {save.error && <Alert>{errorMessage(save.error)}</Alert>}
    <Button loading={save.isPending} disabled={!valid} onClick={() => save.mutate()}>บันทึกและเผยแพร่รูปนี้</Button>
  </Sheet>;
}

export default function CampMapPage() {
  const me = useMe();
  const readOnly = useReadOnly();
  const admin = me.user?.role === "admin" && !readOnly && !inPreview();
  const staff = admin || !!me.staff;
  const cache = useQueryClient();
  const [params] = useSearchParams();
  const [category, setCategory] = useState<MapCategory>(params.get("category") === "activity" ? "activity" : "camp");
  const [search, filter] = useState("");
  const [day, setDay] = useState<number>();
  const [queue, setQueue] = useState<Draft[]>([]);
  const [problem, warn] = useState("");
  const query = useQuery({ queryKey: ["camp-map", admin ? "admin" : staff ? "staff" : "participant", inPreview()], queryFn: ({ signal }) => endpoints.campMap(signal), refetchOnMount: "always", refetchInterval: 60000 });
  const schedule = useQuery({
    queryKey: [admin ? "admin" : "staff", "schedule"],
    queryFn: ({ signal }) => admin ? endpoints.admin.activities(undefined, signal) : endpoints.schedule(undefined, signal),
    enabled: staff && category === "activity",
  });
  const activities = staff ? schedule.data ?? [] : [];
  const days = [...new Set(activities.flatMap(a => a.campDay == null || a.status === "cancelled" ? [] : [a.campDay]))].sort((a,b) => a-b);
  const remove = useMutation({
    mutationFn: endpoints.removeMap,
    onSuccess: () => cache.invalidateQueries({ queryKey: ["camp-map"] }),
  });
  return <Page title="แผนที่">
    <Segmented<MapCategory> label="ประเภทแผนที่" value={category}
      options={[{value: "camp", label: "แผนที่ค่าย"}, {value: "activity", label: "แผนผังกิจกรรม"}]}
      onChange={v => { setCategory(v); filter(""); setDay(undefined); warn(""); }} />
    <TextInput label="ค้นหาชื่อรูปหรือสถานที่" value={search} onChange={e => filter(e.target.value)} />
    {category === "activity" && staff && <>
      {schedule.error && <Alert>{errorMessage(schedule.error)}</Alert>}
      <Chips wrap><Chip on={day === undefined} onClick={() => setDay(undefined)}>ทั้งหมด</Chip>
        {days.map(d => <Chip key={d} on={day === d} onClick={() => setDay(d)}>{dayLabel(d)}</Chip>)}
      </Chips>
    </>}
    {admin && <label>เพิ่มรูป · JPG หรือ PNG ไม่เกิน 8 MB และ 16 ล้านพิกเซลต่อรูป
      <input className="input" type="file" multiple accept="image/png,image/jpeg" onChange={e => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (files.some(f => f.size > 8*1024*1024 || !["image/png","image/jpeg"].includes(f.type))) return warn("กรุณาตรวจชนิดและขนาดไฟล์");
        warn("");
        setQueue(files.map((file,i) => ({ file, staffOnly: category === "activity", sortOrder: i })));
      }} />
    </label>}
    {problem && <Alert>{problem}</Alert>}
    {remove.error && <Alert>{errorMessage(remove.error)}</Alert>}
    {admin && queue.length > 0 && <MapEditor key={queue.length} category={category} activities={activities} initial={queue[0]} close={() => setQueue(q => q.slice(1))} />}
    <Async query={query}>{({items}) => {
      const linked = (m: CampImage) => activities.filter(a => a.id && m.activityIds?.includes(a.id));
      const images = items.filter(m => (staff || m.staffOnly === false) && m.category === category && [m.title,m.location].join(" ").toLowerCase().includes(search.trim().toLowerCase())
        && (day === undefined || linked(m).some(a => a.campDay === day)));
      return images.length ? <MapGallery images={images} actions={m => <>
        {category === "activity" && linked(m).map(a => <p key={a.id}>{dayLabel(a.campDay)} · {formatTime(a.startsAt)} · {a.name}</p>)}
        {admin && <>
          <Button variant="secondary" onClick={() => setQueue([m])}>แก้ไขรูป</Button>
          <Button variant="ghost" disabled={remove.isPending} onClick={() => {
            if (window.confirm(`ลบ “${m.title}” ออกจากแผนที่ค่าย?`)) remove.mutate(m.id);
          }}>ลบรูปนี้</Button>
        </>}
      </>} /> : <EmptyState title="ไม่พบรูปในหมวดนี้" />;
    }}</Async>
  </Page>;
}
