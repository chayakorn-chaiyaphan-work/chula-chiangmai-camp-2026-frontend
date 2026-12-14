import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarDays, CircleCheck, ClipboardCheck, Trophy, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { Async, Badge, IconTile, Row, SectionTitle, Stat } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatDateYear, formatTime, formatWhen, serverNow } from "../../lib/time";

function Quick({ to, title, sub, icon, main }: { to: string; title: string; sub: string; icon: React.ReactNode; main?: boolean }) {
  return (
    <Link to={to} className={`card card--pad${main ? " card--dark" : ""}`} style={{ gap: 6 }}>
      <span className="icon-tile" style={main ? { background: "rgb(255 255 255 / .15)", color: "var(--text-on-dark)" } : undefined}>{icon}</span>
      <strong style={{ fontSize: 16 }}>{title}</strong>
      <span style={{ fontSize: 12, opacity: .8 }}>{sub}</span>
    </Link>
  );
}

/** 4.10 */
export function AdminHomePage() {
  const query = useQuery({ queryKey: ["admin", "dashboard"], queryFn: ({ signal }) => endpoints.admin.dashboard(signal), refetchInterval: 30_000, refetchOnWindowFocus: true });
  return (
    <Page title="สวัสดี พี่แอดมิน">
      <Async query={query}>
        {(d) => {
          const round = d.currentCheckinRound;
          const missingParticipants = (d.missingByGroup ?? []).reduce((s, g) => s + (g.count ?? 0), 0);
          const missingText = (d.missingByGroup ?? []).slice(0, 2).map((g) => `${g.group?.name} ${g.count}`).join(" · ");
          return (
            <>
              <p className="muted" style={{ fontSize: 13 }}>วันที่ {d.campDay} ของค่าย · {formatDateYear(new Date(serverNow()).toISOString())} · {formatTime(new Date(serverNow()).toISOString())}</p>
              <div className="split">
                <Quick main to="/admin/checkin" title="เช็คชื่อ" sub="น้อง / staff · รหัสหรือ QR" icon={<CircleCheck size={20} />} />
                <Quick main to="/admin/status" title="อัปเดตสถานะ" sub="เข้า-ออกค่าย ลูกค่าย / staff" icon={<UsersRound size={20} />} />
                <Quick to="/admin/scores/new" title="ให้คะแนนกลุ่ม" sub="พิมพ์คะแนน" icon={<Trophy size={20} />} />
                <Quick to="/admin/announcements/new" title="เขียนประกาศ" sub="ส่ง LINE ได้" icon={<Bell size={20} />} />
              </div>
              <div className="stats stats--2">
                <Stat value={`${d.presence?.participantsInCamp ?? 0}/${d.presence?.participantsTotal ?? 0}`} label="ลูกค่ายอยู่ในค่าย" />
                <Stat value={`${d.presence?.staffInCamp ?? 0}/${d.presence?.staffTotal ?? 0}`} label="staff อยู่ในค่าย" />
                <Stat value={round ? `${round.participants?.checkedIn ?? 0}/${round.participants?.total ?? 0}` : "-"} label={round ? `เช็คชื่อ${round.label ?? ""} (น้อง)` : "ยังไม่มีรอบเช็คชื่อ"} />
                <Stat tone="pink" value={d.pendingSubmissions ?? 0} label="หลักฐานรอตรวจ" />
              </div>
              <SectionTitle title="ต้องดำเนินการ" />
              <div className="card list">
                <Row lead={<IconTile tone="pink"><ClipboardCheck size={18} /></IconTile>} title={`หลักฐานรอตรวจ ${d.pendingSubmissions ?? 0} รายการ`} sub={d.oldestPendingAt ? `เก่าสุดส่งเมื่อ ${formatWhen(d.oldestPendingAt)}` : "ไม่มีค้าง"} to="/admin/evidence" />
                <Row lead={<IconTile><CircleCheck size={18} /></IconTile>} title={`ยังไม่เช็คชื่อ: น้อง ${missingParticipants} คน · staff ${d.missingStaff ?? 0} คน`} sub={missingText || undefined} to="/admin/checkin" />
                <Row lead={<IconTile><UsersRound size={18} /></IconTile>} title={`ออกชั่วคราว ${d.presence?.temporarilyOut ?? 0} คน`} to="/admin/status?status=temporarily_out" />
              </div>
              <SectionTitle title="กิจกรรมตอนนี้" />
              {d.currentActivity ? (
                <div className="card list">
                  <Row lead={<IconTile><CalendarDays size={18} /></IconTile>} title={d.currentActivity.name} sub={`${formatTime(d.currentActivity.startsAt)}–${formatTime(d.currentActivity.endsAt)} · ${d.currentActivity.location ?? ""}`} trail={<Badge>กำลังจัด</Badge>} to={`/admin/activities/main/${d.currentActivity.id}`} />
                </div>
              ) : <p className="muted">ไม่มีกิจกรรมที่กำลังจัด</p>}
            </>
          );
        }}
      </Async>
    </Page>
  );
}

/** 4.12 */
export function AdminGroupsPage() {
  const query = useQuery({ queryKey: ["admin", "groups"], queryFn: ({ signal }) => endpoints.admin.groups(signal) });
  return (
    <Page title="ทุกกลุ่ม">
      <Async query={query}>
        {(groups) => (
          <div className="card list">
            {[...groups].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).map((g) => (
              <Row
                key={g.group?.id}
                lead={<span className="rank">#{g.rank}</span>}
                title={g.group?.name}
                sub={`${g.mentor?.name ?? "ยังไม่มีพี่กลุ่ม"} · อยู่ในค่าย ${g.inCampCount ?? 0}/${g.participantCount ?? 0} คน`}
                trail={<strong className="accent-text">{g.totalScore} คะแนน</strong>}
                to={`/admin/groups/${g.group?.id}`}
              />
            ))}
          </div>
        )}
      </Async>
    </Page>
  );
}
