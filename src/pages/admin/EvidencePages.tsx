import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMe } from "../../auth/SessionProvider";
import type { Submission } from "../../api/types";
import { endpoints } from "../../api/endpoints";
import { errorMessage } from "../../api/errors";
import { Alert, Async, Badge, Button, Chip, Chips, EmptyState, KeyValues, List, Row, TextArea } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatWhen } from "../../lib/time";

function totalPoints(s: Submission) {
  return s.awardedPoints ?? ((s.specialActivity?.points ?? 0) + (s.bonusPoints ?? 0));
}

type Status = "pending" | "approved" | "rejected";
const LABEL: Record<Status, string> = { pending: "รอตรวจ", approved: "อนุมัติ", rejected: "ไม่อนุมัติ" };

/** 4.2 */
export function EvidenceQueuePage() {
  const staff = useMe().user?.role === "staff";
  const [params, setParams] = useSearchParams();
  const status = (["approved", "rejected"].includes(params.get("status") ?? "") ? params.get("status") : "pending") as Status;
  const query = useQuery({ queryKey: [staff ? "staff" : "admin", "submissions", status], queryFn: ({ signal }) => staff ? endpoints.staffSubmissions(status, signal) : endpoints.admin.submissions(status, signal), refetchInterval: 30_000, refetchOnWindowFocus: true });
  return (
    <Page title="ตรวจหลักฐาน" back={staff ? "/staff/special" : "/admin/manage"}>
      <Chips>
        {(Object.keys(LABEL) as Status[]).map((s) => (
          <Chip key={s} on={s === status} onClick={() => setParams(s === "pending" ? {} : { status: s }, { replace: true })}>{LABEL[s]}{s === status && query.data ? ` ${query.data.length}` : ""}</Chip>
        ))}
      </Chips>
      <Async query={query}>
        {(list) => list.length ? (
          <List>
            {list.map((s) => (
              <Row
                key={s.id}
                lead={s.imageUrls?.[0] ? <img src={s.imageUrls[0]} alt="" style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover" }} /> : <span className="icon-tile"><Camera size={18} /></span>}
                title={s.specialActivity?.title}
                sub={`${s.group?.name ?? ""} · ส่งโดย น้อง${s.submittedBy?.nickname ?? ""} · ${formatWhen(s.createdAt)}`}
                to={`/${staff ? "staff" : "admin"}/evidence/${s.id}`}
              />
            ))}
          </List>
        ) : <EmptyState title={status === "pending" ? "ไม่มีหลักฐานรอตรวจ" : "ยังไม่มีรายการ"} />}
      </Async>
    </Page>
  );
}

/** 4.3 */
export function EvidenceReviewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const staff = useMe().user?.role === "staff";
  const readOnly = useReadOnly() || staff;
  const [reason, setReason] = useState("");
  const query = useQuery({ queryKey: [staff ? "staff" : "admin", "submission", id], queryFn: ({ signal }) => staff ? endpoints.staffSubmission(id, signal) : endpoints.admin.submission(id, signal), refetchInterval: 30_000 });
  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "submissions"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["scoreboard"] });
    navigate("/admin/evidence", { replace: true });
  };
  const approve = useMutation({ mutationFn: () => endpoints.admin.approve(id), onSuccess: done });
  const reject = useMutation({ mutationFn: () => endpoints.admin.reject(id, reason.trim()), onSuccess: done });
  const resubmit = useMutation({ mutationFn: () => endpoints.admin.allowResubmit(id), onSuccess: done });
  const error = approve.error || reject.error || resubmit.error;

  return (
    <Page title="ตรวจหลักฐาน" back={staff ? "/staff/evidence" : "/admin/evidence"}>
      <Async query={query}>
        {(s) => (
          <>
            {(s.imageUrls ?? []).map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noreferrer"><img className="evidence-img" src={src} alt={`รูปหลักฐาน ${i + 1} (แตะเพื่อขยาย)`} /></a>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <strong style={{ fontSize: 17 }}>{s.specialActivity?.title}</strong>
              <Badge tone={s.status === "approved" ? "dark" : s.status === "rejected" ? "danger" : "gold"}>{LABEL[s.status as Status]}</Badge>
            </div>
            <KeyValues items={[
              ["กลุ่ม", `${s.group?.name ?? ""} (${s.group?.code ?? ""})`],
              ["ส่งโดย", `น้อง${s.submittedBy?.nickname ?? ""} · ${formatWhen(s.createdAt)}`],
              ["ข้อความ", s.text || "-"],
              ["คะแนน", s.status === "rejected" ? "ไม่ได้รับคะแนน" : s.waitingForEarlier ? "รอตรวจรายการก่อนหน้า" : totalPoints(s) ? `+${totalPoints(s)} เข้ากลุ่ม` : "รอผู้ดูแลกำหนด"],
              ["โบนัสส่งไว", s.speedRank ? `อันดับ ${s.speedRank} · รวมโบนัส +${s.bonusPoints} คะแนนแล้ว` : undefined],
              ["เหตุผลที่ไม่อนุมัติ", s.rejectReason || undefined],
            ]} />
            {error && <Alert>{errorMessage(error)}</Alert>}
            {staff && <p className="muted">ตรวจดูหลักฐานได้ · ผู้ดูแลเป็นผู้อนุมัติและให้คะแนน</p>}
            {s.status === "pending" && !readOnly && !s.specialActivity?.points && <Button onClick={() => navigate(`/admin/activities/special/${s.specialActivity?.id}`)}>กำหนดคะแนนก่อนอนุมัติ</Button>}
            {s.status === "pending" && !readOnly && !!s.specialActivity?.points && (
              <>
                {s.waitingForEarlier && <p className="muted">ตรวจหลักฐานที่ส่งก่อนในมิชชั่นนี้ก่อน เพื่อจัดอันดับโบนัสส่งไว</p>}
                <TextArea label="เหตุผล (ต้องใส่ถ้าไม่อนุมัติ)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น รูปไม่ชัด เห็นสมาชิกไม่ครบ" />
                <div className="button-row">
                  <Button variant="secondary" loading={reject.isPending} disabled={!reason.trim()} onClick={() => reject.mutate()}>ไม่อนุมัติ</Button>
                  <Button disabled={s.waitingForEarlier} loading={approve.isPending} onClick={() => approve.mutate()}>{s.waitingForEarlier ? "รอคิวก่อนหน้า" : `อนุมัติ +${totalPoints(s)}`}</Button>
                </div>
              </>
            )}
            {s.status === "rejected" && !s.canResubmit && !readOnly && (
              <Button variant="secondary" loading={resubmit.isPending} onClick={() => resubmit.mutate()}>อนุญาตให้กลุ่มส่งใหม่</Button>
            )}
          </>
        )}
      </Async>
    </Page>
  );
}
