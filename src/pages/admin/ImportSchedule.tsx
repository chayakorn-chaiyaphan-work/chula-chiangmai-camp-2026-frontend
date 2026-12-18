import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import { Alert, Button, Sheet } from "../../components/ui";
import { formatTime } from "../../lib/time";

export function ImportSchedule() {
  const cache = useQueryClient();
  const [file, setFile] = useState<File>();
  const task = useMutation({
    mutationFn: ({ csv, apply }: { csv: File; apply: boolean }) => {
      const body = new FormData();
      body.append("file", csv);
      return endpoints.importAP(body, apply);
    },
    onSuccess: result => {
      if (result.applied) return cache.invalidateQueries({ queryKey: ["admin", "schedule"] });
    },
  });
  const data = task.data;
  return <>
    <label>ตรวจไฟล์ Main AP ก่อนนำเข้า (CSV 25–28 ธ.ค. 2569)
      <input className="input" type="file" accept=".csv" disabled={task.isPending} onChange={e => {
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
        <p>ทั้งหมด {data.total} · ข้ามรายการซ้ำ {data.skipped} · {data.applied ? "เพิ่มแล้ว" : "จะเพิ่ม"} {data.total - data.skipped}</p>
        {!data.applied && data.total > data.skipped && <Button onClick={() => task.mutate({ csv: file, apply: true })}>ยืนยันนำเข้าเป็นฉบับร่าง</Button>}
        {data.rows.map((row,i) => <p key={i}>{row.Day ? "Day " + row.Day : "วันซ้อม"} · {formatTime(row.Start)}{!row.OpenEnd && " – " + formatTime(row.End)} · {row.Name}</p>)}
      </>}
    </Sheet>
  </>;
}
