import { useQuery } from "@tanstack/react-query";
import { Lock, Phone } from "lucide-react";
import { useParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { useMe } from "../../auth/SessionProvider";
import { Async, Avatar, Card, KeyValues, Note, Row, SectionTitle } from "../../components/ui";
import { Page } from "../../layouts/Shell";

export function GroupPage() {
  const me = useMe();
  const query = useQuery({ queryKey: ["group", "me"], queryFn: ({ signal }) => endpoints.myGroup(signal) });
  const friendsAllowed = me.features?.friendProfiles !== false;
  return (
    <Page title="กลุ่มของฉัน">
      <Async query={query}>
        {(g) => (
          <>
            <Card pad tone="dark">
              <span style={{ fontSize: 13, color: "var(--text-on-dark-muted)" }}>{g.group?.code}</span>
              <strong style={{ font: "600 24px var(--font-heading)" }}>{g.group?.name}</strong>
              <span style={{ fontSize: 13, color: "var(--text-on-dark-muted)" }}>น้อง {g.members?.length ?? 0} คน · พี่กลุ่ม 1 คน</span>
            </Card>
            {g.mentor && (
              <>
                <SectionTitle title="พี่กลุ่ม" />
                <div className="card list">
                  <Row
                    lead={<Avatar src={g.mentor.pictureUrl} name={g.mentor.nickname || g.mentor.name} />}
                    title={g.mentor.nickname || g.mentor.name}
                    sub={[g.mentor.academicYear && (g.mentor.academicYear === "บัณฑิต" ? "บัณฑิต" : `ปี ${g.mentor.academicYear}`), g.mentor.faculty, g.mentor.phone].filter(Boolean).join(" · ")}
                    trail={g.mentor.phone ? <a className="pill" href={`tel:${g.mentor.phone.replace(/[^\d+]/g, "")}`}><Phone size={16} aria-hidden="true" /> โทร</a> : undefined}
                  />
                </div>
              </>
            )}
            <SectionTitle title="เพื่อนในกลุ่ม" action={<span className="muted" style={{ fontSize: 13 }}>{g.members?.length ?? 0} คน</span>} />
            <div className="card list">
              {(g.members ?? []).map((m) => (
                <Row
                  key={m.userId}
                  lead={<Avatar src={m.pictureUrl} name={m.nickname || m.firstName} size="small" />}
                  title={`น้อง${m.nickname ?? ""}${m.userId === me.user?.id ? " (น้อง)" : ""}`}
                  sub={[m.firstName, m.school, m.grade].filter(Boolean).join(" · ")}
                  to={friendsAllowed && m.userId && m.userId !== me.user?.id ? `/group/friends/${encodeURIComponent(m.userId)}` : undefined}
                />
              ))}
            </div>
            <Note icon={<Lock size={16} />}>เห็นชื่อ ชื่อเล่น และโรงเรียนของเพื่อน ไม่เห็นข้อมูลสุขภาพหรือเบอร์ติดต่อ</Note>
          </>
        )}
      </Async>
    </Page>
  );
}

export function FriendPage() {
  const { userId = "" } = useParams();
  const query = useQuery({ queryKey: ["friend", userId], queryFn: ({ signal }) => endpoints.friend(userId, signal) });
  return (
    <Page title="ข้อมูลเพื่อน" back="/group">
      <Async query={query}>
        {(f) => !f ? <Note>ไม่พบข้อมูลเพื่อน</Note> : (
          <>
            <div className="hello">
              <Avatar src={f.pictureUrl} name={f.nickname || f.firstName} size="large" />
              <div>
                <h2>น้อง{f.nickname}</h2>
                <p className="muted">{f.firstName}</p>
              </div>
            </div>
            <KeyValues items={[["ชื่อเล่น", f.nickname], ["โรงเรียน", f.school], ["ระดับชั้น", f.grade]]} />
            <Note icon={<Lock size={16} />}>เห็นได้เฉพาะข้อมูลทั่วไป ข้อมูลสุขภาพและเบอร์ติดต่อของเพื่อนเป็นความลับ</Note>
          </>
        )}
      </Async>
    </Page>
  );
}
