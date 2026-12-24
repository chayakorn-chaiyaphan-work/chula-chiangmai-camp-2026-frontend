import { MyRoom } from "../../components/MyRoom";
import { AnnouncementList } from "../../components/AnnouncementList";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Sparkles, CircleAlert, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { useMe } from "../../auth/SessionProvider";
import { Async, Avatar, Badge, Card, List, ProfileHeader, Row, SectionTitle, Stat, StatsGrid } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { campDate, formatDate, formatRemaining, formatTime } from "../../lib/time";

export function StaffHomePage() {
  const me = useMe();
  const query = useQuery({ queryKey: ["staff", "home"], queryFn: ({ signal }) => endpoints.staffHome(signal), refetchInterval: 60_000, refetchOnWindowFocus: true });
  const profile = me.staff?.profile;
  return (
    <Page title="หน้าหลัก">
      <Async query={query}>
        {(h) => (
          <>
            <ProfileHeader>
              <Avatar src={me.user?.pictureUrl} name={h.greetingName || me.user?.displayName} size="large" />
              <div>
                <h2>สวัสดี, {h.greetingName || `พี่${profile?.nickname ?? ""}`}</h2>
                <p className="muted" style={{ fontSize: 13 }}>
                  {h.myGroup ? `พี่กลุ่ม · ${h.myGroup.group?.name}` : h.special ? "พี่กิจกรรม · ฝ่ายกิจกรรม" : "staff"}
                </p>
              </div>
            </ProfileHeader>
            <MyRoom />

            {h.myGroup && h.special && <Link className="button button--secondary" to="/staff/my-group">คนในกลุ่ม</Link>}
            {h.myGroup && (
              <Card pad tone="dark">
                <span style={{ fontSize: 13, color: "var(--text-on-dark-muted)" }}>{h.myGroup.group?.name} · {h.myGroup.group?.code}</span>
                <StatsGrid>
                  <Stat tone="dark" value={h.myGroup.memberCount ?? 0} label="น้องในกลุ่ม" />
                  <Stat tone="dark" value={h.myGroup.rank ? `#${h.myGroup.rank}` : "-"} label="อันดับ" />
                  <Stat tone="dark" value={h.myGroup.totalScore ?? 0} label="คะแนน" />
                </StatsGrid>
                {!h.special && <Link to="/staff/scoreboard" style={{ alignSelf: "flex-end", color: "inherit" }}>ดูอันดับทั้งหมด ›</Link>}
              </Card>
            )}
            {h.myGroup && (h.myGroup.attentionCount ?? 0) > 0 && (
              <Link to="/staff/my-group?attention=1" className="note note--pink" style={{ fontSize: 13 }}>
                <CircleAlert size={16} aria-hidden="true" />
                <span style={{ flex: 1 }}>น้อง {h.myGroup.attentionCount} คนมีเรื่องสุขภาพหรืออาหารที่ต้องระวัง</span> ›
              </Link>
            )}
            {h.special && (
              <Link to="/staff/special" className="card card--pad card--dark">
                <span style={{ fontSize: 13, color: "var(--text-on-dark-muted)" }}>กิจกรรมพิเศษ · ภาพรวม</span>
                <StatsGrid>
                  <Stat tone="dark" value={h.special.open ?? 0} label="เปิดอยู่" />
                  <Stat tone="dark" value={h.special.draft ?? 0} label="ฉบับร่าง" />
                  <Stat tone="dark" value={h.special.groupsSubmitted ?? 0} label="กลุ่มส่งแล้ว" />
                </StatsGrid>
              </Link>
            )}

            {h.special && <Link className="button button--secondary" to="/staff/scoreboard">ดูอันดับกลุ่ม</Link>}
            {h.presenceSummary && (
              <List>
                <Row
                  lead={<UsersRound size={20} className="accent-text" aria-hidden="true" />}
                  title="สถานะในค่าย"
                  sub={`ลูกค่ายในค่าย ${h.presenceSummary.participantsInCamp}/${h.presenceSummary.participantsTotal} · Staff ${h.presenceSummary.staffInCamp}/${h.presenceSummary.staffTotal}`}
                  to="/staff/status"
                />
              </List>
            )}

            <SectionTitle title="กิจกรรมถัดไป" action={<Link to="/staff/schedule">ตารางทั้งหมด</Link>} />
            {h.nextActivity ? (
              <Link to={h.nextActivity.startsAt ? `/staff/schedule?date=${campDate(h.nextActivity.startsAt)}` : "/staff/schedule"} className="card card--pad">
                <span><Badge tone="dark">{formatRemaining(h.nextActivity.startsAt)}</Badge></span>
                <strong style={{ font: "600 18px var(--font-heading)" }}>{h.nextActivity.name}</strong>
                <span className="muted" style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
                  <CalendarDays size={14} aria-hidden="true" /> {formatDate(h.nextActivity.startsAt)} · {formatTime(h.nextActivity.startsAt)}–{formatTime(h.nextActivity.endsAt)} · {h.nextActivity.location}
                </span>
              </Link>
            ) : <p className="muted">ไม่มีกิจกรรมถัดไป</p>}
            {(h.myGroup || h.special) && me.features?.specialActivities !== false && (
              <>
                <SectionTitle title={h.myGroup ? "กิจกรรมพิเศษของกลุ่ม" : "กิจกรรมพิเศษที่เปิดอยู่"} />
                {h.openActivities?.length ? <List>
                  {h.openActivities.map(a => (
                    <Row key={a.id} lead={<Sparkles size={18} className="accent-text" />} title={a.title}
                      sub={`ปิดรับ ${formatDate(a.closesAt)} · ${formatTime(a.closesAt)}`}
                      trail={h.myGroup ? <Badge>{a.submitted ? "ส่งแล้ว" : "ยังไม่ส่ง"}</Badge> : undefined}
                      to={h.special ? "/staff/special" : undefined} />
                  ))}
                </List> : <p className="muted">ยังไม่มีกิจกรรมที่เปิดอยู่</p>}
              </>
            )}
          </>
        )}
      </Async>
      <AnnouncementList />
    </Page>
  );
}
