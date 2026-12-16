import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { endpoints } from "../../api/endpoints";
import type { SpecialActivity } from "../../api/types";
import { Async, Badge, Card, EmptyState, Row, SectionTitle } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatRemaining, formatWhen } from "../../lib/time";

function submissionBadge(a: SpecialActivity) {
  const s = a.mySubmission;
  if (!s) return a.status === "open" ? <Badge tone="muted">ยังไม่ส่ง</Badge> : <Badge tone="muted">ไม่ได้ส่ง</Badge>;
  if (s.status === "approved") return <Badge tone="dark">อนุมัติ</Badge>;
  if (s.status === "rejected") return <Badge tone="danger">ไม่อนุมัติ</Badge>;
  return <Badge tone="gold">รอตรวจ</Badge>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function canSubmit(a: SpecialActivity): boolean {
  return a.status === "open" && (!a.mySubmission || Boolean(a.mySubmission.canResubmit));
}

export function SpecialRow({ activity: a }: { activity: SpecialActivity }) {
  const s = a.mySubmission;
  let sub = a.points ? `+${a.points} คะแนน` : "รอกำหนดคะแนน";
  if (a.status === "open") sub += ` · ปิดรับ ${formatWhen(a.closesAt)} (${formatRemaining(a.closesAt)})`;
  if (s?.status === "pending") sub += ` · ส่งแล้วโดย น้อง${s.submittedBy?.nickname ?? ""}`;
  if (s?.status === "approved") sub += " · ได้คะแนนเข้ากลุ่มแล้ว";
  if (s?.status === "rejected" && s.rejectReason) sub += ` · ${s.rejectReason}`;
  return (
    <Row
      lead={<Sparkles size={18} className="accent-text" aria-hidden="true" />}
      title={a.title}
      sub={sub}
      trail={submissionBadge(a)}
      to={canSubmit(a) ? `/special/${a.id}/submit` : undefined}
    />
  );
}

export function SpecialPage() {
  const query = useQuery({ queryKey: ["special", "participant"], queryFn: ({ signal }) => endpoints.specialActivities(signal), refetchInterval: 30_000, refetchOnWindowFocus: true });
  return (
    <Page title="กิจกรรมพิเศษ">
      <p className="muted">ทำกิจกรรมพิเศษ รับคะแนนเข้ากลุ่ม</p>
      <Async query={query}>
        {(list) => {
          const open = list.filter((a) => a.status === "open");
          const closed = list.filter((a) => a.status === "closed");
          const earned = list.reduce((sum, a) => sum + (a.mySubmission?.status === "approved" ? a.points ?? 0 : 0), 0);
          return (
            <>
              <Card pad tone="accent"><strong>เปิดอยู่ {open.length} กิจกรรม · ได้แล้ว +{earned} คะแนน</strong></Card>
              <SectionTitle title="เปิดอยู่ตอนนี้" />
              {open.length ? <div className="card list">{open.map((a) => <SpecialRow key={a.id} activity={a} />)}</div> : (
                <EmptyState icon={<Sparkles />} title="ยังไม่มีกิจกรรมที่เปิดอยู่" description="กิจกรรมใหม่จะขึ้นที่นี่เมื่อพี่กิจกรรมเปิดให้ ติดตามไว้นะ" />
              )}
              {closed.length > 0 && (
                <>
                  <SectionTitle title="ปิดรับแล้ว" />
                  <div className="card list">{closed.map((a) => <SpecialRow key={a.id} activity={a} />)}</div>
                </>
              )}
            </>
          );
        }}
      </Async>
    </Page>
  );
}
