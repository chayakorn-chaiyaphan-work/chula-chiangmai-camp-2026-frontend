import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import { Alert, Button, Sheet } from "../../components/ui";
import { formatTime } from "../../lib/time";

export function ImportSchedule() {
  const cache = useQueryClient();
  const [file, setFile] = useState<File>();
  const plans = file?.name.toLowerCase().endsWith(".json");
  const task = useMutation({
    mutationFn: ({ csv, apply }: { csv: File; apply: boolean }) => {
      const body = new FormData();
      body.append("file", csv);
      return endpoints.importAP(body, apply);
    },
    onSuccess: result => {
      if (result.applied) return cache.invalidateQueries({ predicate: q => q.queryKey.includes("schedule") || q.queryKey.includes("home") });
    },
  });
  const data = task.data;
  return <>
    <label>ตรวจไฟล์ Main AP ก่อนนำเข้า (CSV หรือ AP แยกฝ่าย JSON)
      <input className="input" type="file" accept=".csv,.json" disabled={task.isPending} onChange={e => {
        const csv = e.target.files?.[0];
        e.target.value = "";
        if (csv) { setFile(csv); task.mutate({ csv, apply: false }); }
      }} />
    </label>
    <Sheet open={!!file} title="นำเข้าตารางกิจกรรม" onClose={() => { if (!task.isPending) { setFile(undefined); task.reset(); } }}>
      <p>{file?.name}</p>
      {task.isPending && <p>กำลังประมวลผล…</p>}
      {task.error && <Alert>{errorMessage(task.error)}</Alert>}
      {data && file && <>
        <p>ทั้งหมด {data.total} · {plans ? "ไม่เปลี่ยน" : "ข้ามรายการซ้ำ"} {data.skipped} · {plans ? (data.applied ? "อัปเดตแล้ว" : "จะอัปเดต") : (data.applied ? "เพิ่มแล้ว" : "จะเพิ่ม")} {data.total - data.skipped}</p>
        {!data.applied && data.total > data.skipped && <Button onClick={() => task.mutate({ csv: file, apply: true })}>{plans ? "ยืนยันอัปเดตตารางกลางและแผนฝ่าย คงสถานะเผยแพร่เดิม" : "ยืนยันนำเข้าเป็นฉบับร่าง"}</Button>}
        {data.rows.map((row,i) => <p key={i}>{row.Day ? "Day " + row.Day : "วันซ้อม"} · {formatTime(row.Start)}{!row.OpenEnd && " – " + formatTime(row.End)} · {row.Name}</p>)}
      </>}
    </Sheet>
  </>;
}
