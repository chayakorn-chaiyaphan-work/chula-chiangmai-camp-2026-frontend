import { participantSpecialQuery } from "../../api/queries";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import type { SpecialActivity } from "../../api/types";
import { Async, Badge, Card, EmptyState, List, Row, SectionTitle } from "../../components/ui";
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
  const points = s?.awardedPoints ?? a.points;
  let sub = points ? `+${points} คะแนน` : "รอกำหนดคะแนน";
  if (a.status === "open") sub += ` · ปิดรับ ${formatWhen(a.closesAt)} (${formatRemaining(a.closesAt)})`;
  if (s?.status === "pending") sub += ` · ส่งแล้วโดย น้อง${s.submittedBy?.nickname ?? ""}`;
  if (s?.status === "approved") sub += s.speedRank ? ` · ส่งไวอันดับ ${s.speedRank} (รวมโบนัส +${s.bonusPoints})` : " · ได้คะแนนเข้ากลุ่มแล้ว";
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
  const query = useQuery(participantSpecialQuery);
  return (
    <Page title="กิจกรรมพิเศษ">
      <p className="muted">ส่งหลักฐานให้ผ่าน 3 กลุ่มแรก รับโบนัส 10% · 5% · 3% ตามเวลาส่ง หากส่งใหม่จะใช้เวลาใหม่</p>
      <Async query={query}>
        {(list) => {
          const open = list.filter((a) => a.status === "open");
          const closed = list.filter((a) => a.status === "closed");
          const earned = list.reduce((sum, a) => sum + (a.mySubmission?.status === "approved" ? a.mySubmission.awardedPoints ?? a.points ?? 0 : 0), 0);
          return (
            <>
              <Card pad tone="accent"><strong>เปิดอยู่ {open.length} กิจกรรม · ได้แล้ว +{earned} คะแนน</strong></Card>
              <SectionTitle title="เปิดอยู่ตอนนี้" />
              {open.length ? <List>{open.map((a) => <SpecialRow key={a.id} activity={a} />)}</List> : (
                <EmptyState icon={<Sparkles />} title="ยังไม่มีกิจกรรมที่เปิดอยู่" description="กิจกรรมใหม่จะขึ้นที่นี่เมื่อพี่กิจกรรมเปิดให้ ติดตามไว้นะ" />
              )}
              {closed.length > 0 && (
                <>
                  <SectionTitle title="ปิดรับแล้ว" />
                  <List>{closed.map((a) => <SpecialRow key={a.id} activity={a} />)}</List>
                </>
              )}
            </>
          );
        }}
      </Async>
    </Page>
  );
}
