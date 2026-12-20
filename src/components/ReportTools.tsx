import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { endpoints } from "../api/endpoints";
import { Alert, Async, Pill, Sheet } from "./ui";

export function ExcelDownload({ url, name }: { url: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, { credentials:"same-origin", cache:"no-store", signal: AbortSignal.timeout?.(60000) });
      if (!response.ok || !/spreadsheet|octet-stream|excel/i.test(response.headers.get("content-type") ?? "")) throw new Error();
      const blob = await response.blob();
      const excel = new File([blob], name + ".xlsx", {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
      setFile(excel);
      const link = document.createElement("a");
      link.download = excel.name;
      link.href = URL.createObjectURL(excel);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch { setError("ดาวน์โหลดไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อและเข้าสู่ระบบใหม่"); }
    finally { setBusy(false); }
  }
  return <div>
    <button type="button" className="pill" disabled={busy} onClick={download}>{busy ? "กำลังเตรียมไฟล์…" : "ดาวน์โหลด Excel"}</button>
    {file && navigator.canShare?.({ files:[file] }) && <Pill onClick={() => navigator.share({files:[file]}).catch(e => { if (e.name !== "AbortError") setError("บันทึกไฟล์ไม่ได้"); })}>แชร์ / บันทึกลงไฟล์</Pill>}
    {file && <small style={{display:"block"}}>หากไม่พบไฟล์ ให้เปิดหน้านี้ใน Safari หรือ Chrome และเข้าสู่ระบบอีกครั้ง</small>}
    {error && <Alert>{error}</Alert>}
  </div>;
}

export function ReportViewer({ type, title }: { type: string; title: string }) {
  const [open,setOpen] = useState(false);
  const query = useQuery({
    queryKey:["admin","report",type], enabled:open, gcTime:0, staleTime:0,
    queryFn:({signal}) => endpoints.admin.report(type,signal),
  });
  return <>
    <Pill onClick={() => setOpen(true)}>ดูในแอป</Pill>
    <Sheet open={open} onClose={() => setOpen(false)} title={title}>
      {open && <Async query={query}>{rows => {
        const columns = Array.from(new Set(rows.flatMap(Object.keys))).sort();
        return rows.length ? <div style={{overflowX:"auto"}}>
          <table className="report-table"><caption>{rows.length} รายการ</caption>
          <thead><tr>{columns.map(key => <th key={key}>{labels[key] ?? key}</th>)}</tr></thead>
          <tbody>{rows.map((row,i) => <tr key={i}>{columns.map(key => <td key={key}>{String(row[key] ?? "–")}</td>)}</tr>)}</tbody></table>
        </div> : <p>ยังไม่มีข้อมูล</p>;
      }}</Async>}
    </Sheet>
  </>;
}

const labels: Record<string,string> = {
  name:"ชื่อ", nickname:"ชื่อเล่น", group:"กลุ่ม", code:"รหัส", type:"ประเภท", phone:"เบอร์โทร",
  status:"สถานะ", round:"รอบ", checkedInAt:"เวลาเช็คชื่อ", totalScore:"คะแนนรวม", rank:"อันดับ",
  dietType:"ประเภทอาหาร",count:"จำนวน",medicalConditions:"โรคประจำตัว",drugAllergies:"แพ้ยา",foodAllergies:"แพ้อาหาร",
};
