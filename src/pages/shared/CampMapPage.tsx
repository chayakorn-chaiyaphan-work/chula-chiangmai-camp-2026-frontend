import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPinned, Upload, ZoomIn } from "lucide-react";
import { useState } from "react";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import { useMe } from "../../auth/SessionProvider";
import { Alert, Async, Button, Card, Segmented } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";

export default function CampMapPage() {
  const me = useMe();
  const readOnly = useReadOnly();
  const admin = me.user?.role === "admin" && !readOnly;
  const cache = useQueryClient();
  const [category, setCategory] = useState<"camp" | "activity">("camp");
  const label = category === "camp" ? "แผนที่ค่าย" : "แผนผังกิจกรรม";
  const [files, setFiles] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [problem, setProblem] = useState("");
  const query = useQuery({
    queryKey: ["camp-map"],
    queryFn: ({signal}) => endpoints.campMap(signal),
    refetchOnMount: "always",
    refetchInterval: 60000,
  });
  const save = useMutation({
    mutationFn: async (id: string | null) => {
      if (id) return endpoints.removeMap(id);
      for (const file of files) {
        const body = new FormData();
        body.append("image", file);
        await endpoints.uploadMap(category, body);
        setFiles(queue => queue.slice(1));
      }
    },
    onSettled: () => cache.invalidateQueries({ queryKey: ["camp-map"] }),
  });
  const images = query.data?.items.filter(item => item.category === category) ?? [];
  return (
    <Page title="แผนที่">
      <Segmented<"camp" | "activity"> label="ประเภทแผนที่" value={category}
        options={[{value: "camp", label: "แผนที่ค่าย"}, {value: "activity", label: "แผนผังกิจกรรม"}]}
        onChange={next => {
          if (save.isPending || next === category) return;
          setCategory(next);
          setFiles([]);
          setProblem("");
          save.reset();
        }} />
      <Async query={query}>
        {() => <>
          {admin && <>
            <label className="field">
              <span className="field__label">เพิ่ม{label}</span>
              <input className="input" type="file" multiple accept="image/png,image/jpeg" key={inputKey}
                disabled={save.isPending} onChange={event => {
                  save.reset();
                  const next = Array.from(event.target.files ?? []);
                  const invalid = next.some(file => !["image/png", "image/jpeg"].includes(file.type) || file.size > 8*1024*1024);
                  setProblem(invalid ? "เลือกรูป JPG หรือ PNG ขนาดไม่เกิน 8 MB ต่อรูป" : "");
                  setFiles(invalid ? [] : next);
                  setInputKey(key => key + 1);
                }} />
              <span className="field__hint">เลือกได้หลายรูป · JPG หรือ PNG ไม่เกิน 8 MB และ 16 ล้านพิกเซลต่อรูป</span>
            </label>
            {files.length > 0 && <div style={{overflowWrap:"anywhere"}}>{files.map(file => file.name).join(" · ")}</div>}
            {problem && <Alert>{problem}</Alert>}
            {save.error && <Alert>{errorMessage(save.error)}</Alert>}
            <Button icon={<Upload size={18}/>} disabled={!files.length || save.isPending} onClick={() => save.mutate(null)}>
              เผยแพร่{label}{files.length > 0 && ` (${files.length} รูป)`}
            </Button>
          </>}
          {!images.length && <div className="card camp-map-empty">
            <MapPinned size={36} aria-hidden="true" />
            <strong>ยังไม่มี{label}</strong>
          </div>}
          {images.map((item, index) => (
            <Card pad key={item.id}>
              <a className="camp-map" href={item.imageUrl} target="_blank" rel="noreferrer">
                <img loading="lazy" src={item.imageUrl} alt={`${label} รูปที่ ${index + 1}`} />
                <span><ZoomIn size={18} /> เปิดภาพขนาดเต็ม · {index + 1}/{images.length}</span>
              </a>
              {admin && <Button variant="secondary" disabled={save.isPending} onClick={() => {
                if (window.confirm(`ลบ${label}รูปที่ ${index + 1} ออกจากหน้าของทุกคนในค่าย?`)) save.mutate(item.id);
              }}>ลบรูปนี้</Button>}
            </Card>
          ))}
        </>}
      </Async>
    </Page>
  );
}
