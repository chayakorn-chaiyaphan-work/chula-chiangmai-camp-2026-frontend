import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { endpoints } from "../api/endpoints";
import { formatWhen } from "../lib/time";
import { Async, List, Row, SectionTitle } from "./ui";

export function AnnouncementList() {
  const news = useQuery({ queryKey: ["announcements"], queryFn: ({ signal }) => endpoints.announcements(signal), refetchInterval: 60000 });
  return <section>
    <SectionTitle title="ประกาศ" />
    <Async query={news}>{items => items.length ? <List>
      {items.map(n => <Row key={n.id} lead={<Bell size={18} className="accent-text" />}
        title={(n.pinned ? "📌 " : "") + n.title}
        sub={<span style={{ whiteSpace: "pre-wrap" }}>{n.message} · {n.createdByName} {formatWhen(n.publishedAt)}</span>} />)}
    </List> : <p className="muted">ยังไม่มีประกาศ</p>}</Async>
  </section>;
}
