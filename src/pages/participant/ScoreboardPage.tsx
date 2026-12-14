import { useQuery } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { endpoints } from "../../api/endpoints";
import { useMe } from "../../auth/SessionProvider";
import { Async, Badge, EmptyState, Row } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatTime, serverNow } from "../../lib/time";

export function ScoreboardPage() {
  const me = useMe();
  const myGroupId = me.participant?.group?.id;
  const query = useQuery({ queryKey: ["scoreboard"], queryFn: ({ signal }) => endpoints.scoreboard(signal), refetchInterval: 60_000, refetchOnWindowFocus: true });
  return (
    <Page title="อันดับกลุ่ม">
      <Async query={query}>
        {(board) => {
          if (!board.visible) {
            return <EmptyState icon={<EyeOff />} title="ซ่อนอันดับอยู่" description="ทีมจัดค่ายซ่อนอันดับไว้ลุ้นตอนประกาศผล" />;
          }
          const entries = [...(board.entries ?? [])].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
          const top = [entries[1], entries[0], entries[2]];
          return (
            <>
              <p className="muted" style={{ fontSize: 13 }}>อัปเดตล่าสุด {formatTime(new Date(serverNow()).toISOString())} · คะแนนรวมทุกกิจกรรม</p>
              <div className="podium">
                {top.map((e, i) => e && (
                  <div key={e.group?.id} className={`podium__col podium__col--${e.rank}`}>
                    <strong>{e.group?.name}{e.group?.id === myGroupId ? " (เรา)" : ""}</strong>
                    <span className="muted">{e.totalScore} คะแนน</span>
                    <div className="podium__bar" style={{ order: i }}>{e.rank}</div>
                  </div>
                ))}
              </div>
              <div className="card list">
                {entries.map((e) => (
                  <Row
                    key={e.group?.id}
                    lead={<span className="rank">{e.rank}</span>}
                    title={<>{e.group?.name} {e.group?.id === myGroupId && <Badge tone="pink">กลุ่มของน้อง</Badge>}</>}
                    sub={e.group?.code}
                    trail={<strong>{e.totalScore}</strong>}
                  />
                ))}
              </div>
            </>
          );
        }}
      </Async>
    </Page>
  );
}
