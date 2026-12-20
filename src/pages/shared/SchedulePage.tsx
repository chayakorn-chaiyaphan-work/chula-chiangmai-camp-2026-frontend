import { ImportSchedule } from "../admin/ImportSchedule";
import { useMe } from "../../auth/SessionProvider";
import { ActivityTabs } from "../admin/ActivityTabs";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Plus } from "lucide-react";
import { ScheduleDetailSheet } from "./ScheduleDetailSheet";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { DEPARTMENT_LABEL } from "../../api/types";
import { Async, Badge, Chip, Chips, EmptyState, List, Note, Row } from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import { formatDate, formatTime, serverNow } from "../../lib/time";

/** Main-activity schedule (2.2 / 3.4 / 4.11). Admin gets add/edit. */
export function SchedulePage({ admin = false, manage = false }: { admin?: boolean; manage?: boolean }) {
  const me = useMe();
  const readOnly = useReadOnly();
  const [mine, setMine] = useState(false);
  const query = useQuery({
    queryKey: [admin ? "admin" : "staff", "schedule"],
    queryFn: ({ signal }) => (admin ? endpoints.admin.activities(undefined, signal) : endpoints.schedule(undefined, signal)),
  });
  const [selected, select] = useState<string>();
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(serverNow()), 10000);
    return () => window.clearInterval(timer);
  }, []);
  const [day, setDay] = useState<number | null>(null);
  const days = useMemo(() => {
    const map = new Map<number, string>();
    for (const a of query.data ?? []) if (a.campDay != null && a.status !== "cancelled" && !map.has(a.campDay)) map.set(a.campDay, a.startsAt ?? "");
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [query.data]);
  const currentDay = query.data?.find(a => selected && a.id === selected)?.campDay ?? day ?? days.find(([, start]) => start && campDate(start) === campDate(now))?.[0] ?? days[0]?.[0] ?? 1;

  return (
    <Page title={manage ? "จัดการกิจกรรม" : "ตารางกิจกรรม"}>
      {manage && <ActivityTabs value="main" />}
      <Async query={query}>
        {(list) => {
          const items = list.filter((a) => a.campDay === currentDay && a.status !== "cancelled" && (!mine || a.support === "ALL STAFF" || a.responsibleDepartments?.some(d => me.staff?.departments?.includes(d)))).sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!));
          const active = list.find(a => selected && a.id === selected);
          const next = active && list.filter(a => a.status === "published" && a.startsAt && Date.parse(a.startsAt) > Date.parse(active.startsAt ?? ""))
            .sort((a,b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!))[0];
          return (
            <>
              <Chips>
                {days.map(([d, start]) => (
                  <Chip key={d} on={d === currentDay} onClick={() => setDay(d)}>{d === 0 ? "วันซ้อม" : "Day " + d}{start ? ` · ${formatDate(start)}` : ""}</Chip>
                ))}
              </Chips>
              {!!me.staff?.departments?.length && <Chips>
                <Chip on={!mine} onClick={() => setMine(false)}>ทั้งหมด</Chip>
                <Chip on={mine} onClick={() => setMine(true)}>ฝ่ายของฉัน</Chip>
              </Chips>}
              {manage && !readOnly && <ImportSchedule />}
              {manage && !readOnly && <Link className="button button--primary" to="/admin/activities/main/new"><Plus size={20} aria-hidden="true" /><span>เพิ่มกิจกรรมหลัก</span></Link>}
              {items.length ? (
                <List>
                  {items.map((a) => {
                    const live = a.status === "published" && a.startsAt && a.endsAt && Date.parse(a.startsAt) <= now && now < Date.parse(a.endsAt);
                    return (
                      <Row
                        key={a.id}
                        lead={<span className="timeline-time">{formatTime(a.startsAt)}</span>}
                        title={<>{a.name} {live && <Badge tone="dark">กำลังจัด</Badge>} {a.status === "draft" && <Badge tone="muted">ฉบับร่าง</Badge>}</>}
                        sub={[a.endsAt && "ถึง " + formatTime(a.endsAt), a.location, a.support === "ALL STAFF" && "ทุกฝ่าย", (a.responsibleDepartments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(", ")].filter(Boolean).join(" · ")}
                        onClick={() => select(a.id)} chevron
                      />
                    );
                  })}
                </List>
              ) : <EmptyState title="ยังไม่มีกิจกรรมในวันนี้" />}
              {active && <ScheduleDetailSheet key={active.id} activity={active} admin={admin} now={now}
                next={next} onNext={() => { setDay(next?.campDay ?? null); select(next?.id); }} onClose={() => select(undefined)} />}
              {admin && <Note icon={<CircleCheck size={16} />}>พี่ ๆ ทุกฝ่ายเห็นตารางนี้ · ลูกค่ายไม่เห็น</Note>}
            </>
          );
        }}
      </Async>
    </Page>
  );
}

const bangkok = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" });
function campDate(value: number | string | Date) { return bangkok.format(new Date(value)); }
