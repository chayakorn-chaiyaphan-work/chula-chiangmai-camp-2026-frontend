import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CircleCheck, Hourglass, Phone, Sparkles, Trophy } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import type { MyFacultyResults } from "../../api/types";
import { useMe } from "../../auth/SessionProvider";
import { Avatar, Badge, Card, QueryError, Row, SectionTitle, Skeletons } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatDate, formatTime, formatWhen, serverNow } from "../../lib/time";
import { SpecialRow } from "./SpecialPage";

export function HomePage() {
  const me = useMe();
  const group = useQuery({ queryKey: ["group", "me"], queryFn: ({ signal }) => endpoints.myGroup(signal) });
  const special = useQuery({ queryKey: ["special", "participant"], queryFn: ({ signal }) => endpoints.specialActivities(signal), refetchInterval: 30_000, refetchOnWindowFocus: true });
  const news = useQuery({ queryKey: ["announcements"], queryFn: ({ signal }) => endpoints.announcements(signal) });
  const p = me.participant;
  const open = (special.data ?? []).filter((a) => a.status === "open").slice(0, 2);

  return (
    <Page title="หน้าหลัก">
      <div className="hello">
        <Avatar src={me.user?.pictureUrl} name={p?.nickname || me.user?.displayName} size="large" tone="pink" />
        <div>
          <h2>สวัสดี, น้อง{p?.nickname || me.user?.displayName}</h2>
          <p className="muted" style={{ fontSize: 13 }}>{p?.group?.name}{p?.group?.code ? ` · ${p.group.code}` : ""}</p>
        </div>
      </div>

      <FacultyCard />

      {group.isPending ? <Skeletons count={1} /> : group.error ? <QueryError error={group.error} onRetry={() => group.refetch()} /> : group.data && (
        <>
          <div className="score-card">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span>คะแนน{group.data.group?.name}</span>
              <Trophy size={18} aria-hidden="true" />
            </div>
            <strong>{group.data.totalScore ?? 0} คะแนน</strong>
            <div className="score-card__foot">
              <span>{group.data.rank ? `อันดับ ${group.data.rank}` : "ซ่อนอันดับอยู่"}</span>
              <Link to="/scoreboard">ดูอันดับทั้งหมด ›</Link>
            </div>
          </div>
          {group.data.mentor && (
            <Card pad className="hello" as="div">
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Avatar src={group.data.mentor.pictureUrl} name={group.data.mentor.nickname || group.data.mentor.name} />
                <div style={{ flex: 1 }}>
                  <strong>{group.data.mentor.nickname || group.data.mentor.name}</strong>
                  <p className="muted" style={{ fontSize: 12 }}>พี่กลุ่มของน้อง</p>
                </div>
                {group.data.mentor.phone && (
                  <a className="pill" href={`tel:${group.data.mentor.phone.replace(/[^\d+]/g, "")}`}><Phone size={16} aria-hidden="true" /> โทร</a>
                )}
              </div>
            </Card>
          )}
        </>
      )}

      {me.features?.specialActivities !== false && (
        <>
          <SectionTitle title="กิจกรรมพิเศษ" action={<Link to="/special">ดูทั้งหมด</Link>} />
          {special.isPending ? <Skeletons count={1} /> : special.error ? <QueryError error={special.error} onRetry={() => special.refetch()} /> : open.length ? (
            <div className="card list">{open.map((a) => <SpecialRow key={a.id} activity={a} />)}</div>
          ) : (
            <Card pad tone="subtle"><span className="muted" style={{ display: "flex", gap: 8, alignItems: "center" }}><Sparkles size={16} /> ยังไม่มีกิจกรรมที่เปิดอยู่ ติดตามไว้นะ</span></Card>
          )}
        </>
      )}

      <SectionTitle title="ประกาศจากพี่ ๆ" />
      {news.isPending ? <Skeletons count={1} /> : news.error ? <QueryError error={news.error} onRetry={() => news.refetch()} /> : (news.data ?? []).length ? (
        <div className="card list">
          {(news.data ?? []).slice(0, 3).map((n) => (
            <Row key={n.id} lead={<Bell size={18} className="accent-text" />} title={n.title} sub={`${n.message} · ${n.createdByName ?? ""} ${formatWhen(n.publishedAt)}`} />
          ))}
        </div>
      ) : <p className="muted">ยังไม่มีประกาศ</p>}
    </Page>
  );
}

function FacultyCard() {
  const queryClient = useQueryClient();
  const faculty = useQuery({ queryKey: ["faculty", "me"], queryFn: ({ signal }) => endpoints.myFaculty(signal), refetchOnWindowFocus: true });

  // When a reveal time is set, refetch right after it passes (server time). The backend decides what we see.
  const revealAt = faculty.data?.status === "pending" ? faculty.data.revealAt : null;
  useEffect(() => {
    if (!revealAt) return;
    const wait = Date.parse(revealAt) - serverNow() + 1500;
    if (wait > 24 * 3600_000) return;
    const timer = window.setTimeout(() => queryClient.invalidateQueries({ queryKey: ["faculty", "me"] }), Math.max(wait, 1000));
    return () => window.clearTimeout(timer);
  }, [revealAt, queryClient]);

  if (faculty.isPending) return <Skeletons count={1} />;
  if (faculty.error || !faculty.data) return <QueryError error={faculty.error} onRetry={() => faculty.refetch()} />;
  return <FacultyView data={faculty.data} />;
}

export function FacultyView({ data }: { data: MyFacultyResults }) {
  if (data.status !== "revealed") {
    return (
      <Card pad tone="subtle">
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Hourglass size={18} className="muted" aria-hidden="true" />
          <strong style={{ fontSize: 16 }}>คณะที่น้องได้</strong>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>ทีมจัดค่ายจะเปิดให้ดูในวันประกาศผล รอติดตามนะ</p>
        <div className="faculty-locked" aria-label="ยังไม่ประกาศผล">
          {[1, 2, 3].map((n) => <div key={n}><div>{n}</div>???</div>)}
        </div>
      </Card>
    );
  }
  const r = data.results;
  const list = r ? [r.faculty1, r.faculty2, r.faculty3] : [];
  return (
    <Card pad>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Sparkles size={18} className="accent-text" aria-hidden="true" />
        <strong style={{ fontSize: 16, flex: 1 }}>คณะที่น้องได้</strong>
        <Badge tone="pink">ประกาศแล้ว</Badge>
      </div>
      {r ? list.map((name, i) => name && (
        <div className="faculty-row" key={i}>
          <span className="faculty-row__n">{i + 1}</span>
          <span style={{ flex: 1 }}>{name.startsWith("คณะ") ? name : `คณะ${name}`}</span>
          <CircleCheck size={18} aria-hidden="true" />
        </div>
      )) : <p className="muted">ยังไม่มีผลของน้องในระบบ ติดต่อพี่กลุ่มนะ</p>}
      {data.revealedAt && <p className="muted" style={{ fontSize: 12 }}>ประกาศโดยทีมจัดค่าย · {formatDate(data.revealedAt)} {formatTime(data.revealedAt)}</p>}
    </Card>
  );
}
