import { ActivityTabs } from "../admin/ActivityTabs";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { DEPARTMENT_LABEL } from "../../api/types";
import { Async, Badge, Chip, Chips, EmptyState, Note, Row } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { formatDate, formatTime, serverNow } from "../../lib/time";

/** Main-activity schedule (2.2 / 3.4 / 4.11). Admin gets add/edit. */
export function SchedulePage({ admin = false, manage = false }: { admin?: boolean; manage?: boolean }) {
  const query = useQuery({
    queryKey: [admin ? "admin" : "staff", "schedule"],
    queryFn: ({ signal }) => (admin ? endpoints.admin.activities(undefined, signal) : endpoints.schedule(undefined, signal)),
  });
  const [day, setDay] = useState<number | null>(null);
  const days = useMemo(() => {
    const map = new Map<number, string>();
    for (const a of query.data ?? []) if (a.campDay && !map.has(a.campDay)) map.set(a.campDay, a.startsAt ?? "");
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [query.data]);
  const currentDay = day ?? days.find(([, start]) => start && new Date(start).toDateString() === new Date(serverNow()).toDateString())?.[0] ?? days[0]?.[0] ?? 1;

  return (
    <Page title={manage ? "จัดการกิจกรรม" : "ตารางกิจกรรม"}>
      {manage && <ActivityTabs value="main" />}
      <Async query={query}>
        {(list) => {
          const items = list.filter((a) => a.campDay === currentDay && a.status !== "cancelled").sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
          const now = serverNow();
          return (
            <>
              <Chips>
                {days.map(([d, start]) => (
                  <Chip key={d} on={d === currentDay} onClick={() => setDay(d)}>วันที่ {d}{start ? ` · ${formatDate(start)}` : ""}</Chip>
                ))}
              </Chips>
              {manage && <Link className="button button--primary" to="/admin/activities/main/new"><Plus size={20} aria-hidden="true" /><span>เพิ่มกิจกรรมหลัก</span></Link>}
              {items.length ? (
                <div className="card list">
                  {items.map((a) => {
                    const live = a.startsAt && a.endsAt && Date.parse(a.startsAt) <= now && now < Date.parse(a.endsAt);
                    return (
                      <Row
                        key={a.id}
                        lead={<span className="timeline-time">{formatTime(a.startsAt)}</span>}
                        title={<>{a.name} {live && <Badge tone="dark">กำลังจัด</Badge>} {a.status === "draft" && <Badge tone="muted">ฉบับร่าง</Badge>}</>}
                        sub={[a.location, (a.responsibleDepartments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(", ")].filter(Boolean).join(" · ")}
                        to={manage ? `/admin/activities/main/${a.id}` : undefined}
                      />
                    );
                  })}
                </div>
              ) : <EmptyState title="ยังไม่มีกิจกรรมในวันนี้" />}
              {admin && <Note icon={<CircleCheck size={16} />}>พี่ ๆ ทุกฝ่ายเห็นตารางนี้ · ลูกค่ายไม่เห็น</Note>}
            </>
          );
        }}
      </Async>
    </Page>
  );
}
