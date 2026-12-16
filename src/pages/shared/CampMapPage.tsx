import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPinned, Upload, ZoomIn } from "lucide-react";
import { useState } from "react";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import { useMe } from "../../auth/SessionProvider";
import { Alert, Async, Button, Card } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";

export default function CampMapPage() {
  const me = useMe();
  const readOnly = useReadOnly();
  const admin = me.user?.role === "admin" && !readOnly;
  const cache = useQueryClient();
  const [file, setFile] = useState<File>();
  const [problem, setProblem] = useState("");
  const query = useQuery({
    queryKey: ["camp-map"],
    queryFn: ({signal}) => endpoints.campMap(signal),
    refetchOnMount: "always",
    refetchInterval: 60000,
  });
  const save = useMutation({
    mutationFn: async (selected: File | null) => {
      if (!selected) {
        await endpoints.removeMap();
        return {imageUrl: null};
      }
      const body = new FormData();
      body.append("image", selected);
      return endpoints.uploadMap(body);
    },
    onSuccess: async data => {
      await cache.cancelQueries({queryKey:["camp-map"]});
      cache.setQueryData(["camp-map"], data);
      setFile(undefined);
      setProblem("");
    },
  });
  return (
    <Page title="แผนที่ค่าย">
      <Async query={query}>
        {map => <>
          {map.imageUrl ? (
            <Card pad>
              <a className="camp-map" href={map.imageUrl} target="_blank" rel="noreferrer">
                <img src={map.imageUrl} alt="แผนที่และแผนผังบริเวณค่าย" />
                <span><ZoomIn size={18} /> เปิดภาพขนาดเต็ม</span>
              </a>
            </Card>
          ) : (
            <div className="card camp-map-empty">
              <MapPinned size={36} aria-hidden="true" />
              <strong>ยังไม่มีแผนที่ค่าย</strong>
              {!admin && <span>เมื่อผู้ดูแลเพิ่มแผนที่แล้ว รูปจะแสดงที่นี่</span>}
            </div>
          )}
          {admin && <>
            <label className="field">
              <span className="field__label">{map.imageUrl ? "เปลี่ยนแผนที่" : "เพิ่มแผนที่"}</span>
              <input className="input" type="file" accept="image/png,image/jpeg" key={map.imageUrl ?? "empty"}
                disabled={save.isPending} onChange={event => {
                  save.reset();
                  const next = event.target.files?.[0];
                  const invalid = next && (!["image/png","image/jpeg"].includes(next.type) || next.size > 8*1024*1024);
                  setProblem(invalid ? "เลือกรูป JPG หรือ PNG ขนาดไม่เกิน 8 MB" : "");
                  setFile(invalid ? undefined : next);
                }} />
              <span className="field__hint">JPG หรือ PNG ไม่เกิน 8 MB และ 16 ล้านพิกเซล · ทุกคนในค่ายจะเห็นภาพนี้</span>
            </label>
            {problem && <Alert>{problem}</Alert>}
            {save.error && <Alert>{errorMessage(save.error)}</Alert>}
            <Button icon={<Upload size={18}/>} disabled={!file || save.isPending} onClick={() => file && save.mutate(file)}>เผยแพร่แผนที่</Button>
            {map.imageUrl && <Button variant="secondary" disabled={save.isPending} onClick={() => {
              if (window.confirm("ลบแผนที่ออกจากหน้าของทุกคนในค่าย?")) save.mutate(null);
            }}>ลบแผนที่</Button>}
          </>}
        </>}
      </Async>
    </Page>
  );
}
