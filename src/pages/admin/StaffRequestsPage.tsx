import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import { DEPARTMENT_LABEL, type StaffRequest } from "../../api/types";
import { Page, useReadOnly } from "../../layouts/Shell";
import { requestPath, useStaffRequests } from "./useStaffRequests";
import { formatWhen } from "../../lib/time";

export function StaffRequestsPage() {
  const queue = useStaffRequests();
  const client = useQueryClient();
  const readOnly = useReadOnly();
  const [notice, setNotice] = useState("");
  const decision = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) =>
      api.post<void>(requestPath + "/" + id + "/" + action),
    onSettled: async (_, error, { action }) => {
      setNotice(error ? "บันทึกไม่สำเร็จ โปรดตรวจสอบรายการล่าสุด" : action === "approve" ? "ยืนยันบัญชีแล้ว ให้ผู้ขอกดตรวจสอบสถานะ" : "ปฏิเสธคำขอแล้ว");
      await client.invalidateQueries();
    },
  });
  function review(item: StaffRequest, action: "approve" | "reject") {
    const question = action === "approve"
      ? "ตรวจตัวตนและเลขอ้างอิงตรงกันแล้ว ยืนยันให้สิทธิ์ " + item.role + " กับบัญชี LINE นี้หรือไม่?"
      : "ปฏิเสธคำขอนี้หรือไม่?";
    if (window.confirm(item.code + " · " + item.name + "\nLINE · " + (item.displayName || "ไม่ระบุชื่อ") + "\n" + question)) {
      setNotice("");
      decision.mutate({ id: item.id, action });
    }
  }
  return (
    <Page title="ยืนยันบัญชี" back="/admin" action={<button className="button button--secondary button--small" disabled={queue.isFetching} onClick={() => void queue.refetch()}>รีเฟรช</button>}>
      <p>ตรวจชื่อกับทะเบียนและเทียบเลขอ้างอิงบนหน้าจอของผู้ขอก่อนอนุมัติ คำขอรหัส P มีอายุ 24 ชั่วโมง</p>
      {notice && <p role="status">{notice}</p>}
      {queue.isPending ? <p>กำลังโหลดคำขอ…</p> : queue.isError ? <p role="alert">โหลดคำขอไม่ได้ กรุณากดรีเฟรช</p> :
        !queue.data.length ? <p className="card card--pad">ไม่มีคำขอรอยืนยัน</p> :
        <div className="request-grid">{queue.data.map(item => (
          <article key={item.id} className="card card--pad" style={{ gap: 10, overflowWrap: "anywhere" }}>
            <strong>{item.code} · {item.name}</strong>
            <span>{item.departments.map(d => DEPARTMENT_LABEL[d] ?? d).join(" · ")} · สิทธิ์ <b>{item.role === "admin" ? "ผู้ดูแลระบบ (Admin)" : "สตาฟ"}</b></span>
            <span>LINE · {item.displayName || "ไม่ระบุชื่อ"}</span>
            <span>เลขอ้างอิง <b>{item.id.slice(0, 8)}</b> · {formatWhen(item.createdAt)}</span>
            {!readOnly && <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
              <button className="button button--secondary" disabled={decision.isPending} onClick={() => review(item, "reject")}>ปฏิเสธ</button>
              <button className="button button--primary" disabled={decision.isPending} onClick={() => review(item, "approve")}>อนุมัติ</button>
            </div>}
          </article>
        ))}</div>}
    </Page>
  );
}
