import { scheduleQuery } from "../../api/queries";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { DEPARTMENT_LABEL, type Department, type MainActivity } from "../../api/types";
import { useMe } from "../../auth/SessionProvider";
import {
  Async,
  Badge,
  Chip,
  Chips,
  EmptyState,
  Note,
  Sheet,
} from "../../components/ui";
import { Page, useReadOnly } from "../../layouts/Shell";
import {
  campDate,
  formatDate,
  formatTime,
  formatWhen,
  serverNow,
} from "../../lib/time";
import { ActivityTabs } from "../admin/ActivityTabs";
import { ImportSchedule } from "../admin/ImportSchedule";
import { ScheduleDetailSheet } from "./ScheduleDetailSheet";
import { scheduleDays, timeline, type Slot } from "./schedule";
import { DepartmentPlans } from "./DepartmentPlans";
import "./schedule.css";

function ScheduleCard({
  slot,
  now,
  departments: mine,
  onSelect,
}: {
  slot: Slot;
  departments?: Department[];
  now: number;
  onSelect: () => void;
}) {
  const { activity: a, special, start, end } = slot;
  const live =
    !special && a.status === "published" && start <= now && now < end;
  const past = end <= now;
  const departments =
    a.support === "ALL STAFF"
      ? "ทุกฝ่าย"
      : a.responsibleDepartments
          ?.map((d) => DEPARTMENT_LABEL[d] ?? d)
          .join(", ");
  const sub = special
    ? "ปิดรับ " + formatWhen(special.closesAt)
    : [a.location, !mine && departments].filter(Boolean).join(" · ");
  return (
    <li
      className={"schedule-slot" + (live ? " is-live" : past ? " is-past" : "")}
    >
      <time dateTime={a.startsAt} className="timeline-time">
        {formatTime(a.startsAt)}
      </time>
      <button
        type="button"
        className="schedule-card"
        aria-label={[
          formatTime(a.startsAt),
          a.name,
          sub,
          live
            ? "กำลังจัด"
            : special
              ? "พิเศษ"
              : a.status === "draft"
                ? "ฉบับร่าง"
                : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={onSelect}
      >
        <span className="schedule-info">
          <span>{a.name}</span>
          {sub && <small>{sub}</small>}
          <DepartmentPlans activity={a} departments={mine} compact />
        </span>
        {live && <Badge tone="dark">กำลังจัด</Badge>}
        {special && <Badge tone="pink">พิเศษ</Badge>}
        {a.status === "draft" && <Badge tone="muted">ฉบับร่าง</Badge>}
      </button>
    </li>
  );
}

export function SchedulePage({
  admin = false,
  manage = false,
}: {
  admin?: boolean;
  manage?: boolean;
}) {
  const me = useMe();
  const readOnly = useReadOnly();
  const [mine, setMine] = useState(false);
  const query = useQuery({
    refetchOnWindowFocus: true,
    ...scheduleQuery(admin),
  });
  const specials = useQuery({
    queryKey: ["special", "schedule", admin ? "admin" : "staff"],
    queryFn: ({ signal }) => endpoints.specialActivities(signal),
    enabled: !manage,
    refetchInterval: 60000,
  });
  const [selected, select] = useState<string>();
  const [specialId, setSpecialId] = useState<string>();
  const [now, setNow] = useState(serverNow);
  const [params, setParams] = useSearchParams();
  const day = params.get("date");
  const setDay = (date: string) => {
    const next = new URLSearchParams(params);
    next.set("date", date);
    setParams(next, { replace: true });
  };
  const days = useMemo(() => scheduleDays(query.data ?? []), [query.data]);
  const current =
    days.find((d) => d.key === day) ??
    days.find((d) => d.key === campDate(now)) ??
    days[0];
  const departments = me.staff?.departments;
  const items = useMemo(
    () =>
      timeline(
        current,
        manage ? [] : (specials.data ?? []),
        mine ? departments : undefined,
      ),
    [current, manage, specials.data, mine, departments],
  );
  // Wake at the next status change, with a minute fallback for clock corrections.
  useEffect(() => {
    let delay = selected ? 10000 : 60000;
    for (const { start, end } of items) {
      if (start > now) delay = Math.min(delay, start - now);
      if (end > now) delay = Math.min(delay, end - now);
    }
    const timer = window.setTimeout(() => setNow(serverNow()), Math.max(0, now + delay - serverNow()));
    return () => window.clearTimeout(timer);
  }, [items, now, selected]);
  const active = selected
    ? query.data?.find((a) => a.id === selected && a.status !== "cancelled")
    : undefined;
  const special = specialId
    ? specials.data?.find((a) => a.id === specialId)
    : undefined;
  const next =
    active &&
    days
      .flatMap((d) => mine ? timeline(d, [], departments).map(s => s.activity) : d.items)
      .find(
        (a) =>
          a.status === "published" &&
          Date.parse(a.startsAt!) > Date.parse(active.startsAt!),
      );
  function show(a: MainActivity) {
    setNow(serverNow());
    setDay(campDate(a.startsAt!));
    select(a.id);
  }
  return (
    <Page title={manage ? "จัดการกิจกรรม" : "ตารางกิจกรรม"}>
      {manage && <ActivityTabs value="main" />}
      <Async query={query}>
        {() => (
          <>
            {days.length > 0 && (
              <div className="schedule-days" role="group" aria-label="เลือกวัน">
                {days.map(({ key, items: [first] }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === current?.key}
                    onClick={() => setDay(key)}
                  >
                    <span>
                      {first.campDay === 0
                        ? "วันซ้อม"
                        : "วันที่ " + first.campDay}
                    </span>
                    <small>{formatDate(first.startsAt)}</small>
                  </button>
                ))}
              </div>
            )}
            {!!departments?.length && (
              <Chips>
                <Chip on={!mine} onClick={() => setMine(false)}>
                  ทั้งหมด
                </Chip>
                <Chip on={mine} onClick={() => setMine(true)}>
                  ฝ่ายของฉัน
                </Chip>
              </Chips>
            )}
            {manage && !readOnly && (
              <>
                <ImportSchedule />
                <Link
                  className="button button--primary"
                  to="/admin/activities/main/new"
                >
                  <Plus size={20} aria-hidden="true" />
                  <span>เพิ่มกิจกรรมหลัก</span>
                </Link>
              </>
            )}
            {items.length ? (
              <ol className="schedule-list">
                {items.map((slot) => (
                  <ScheduleCard
                    key={(slot.special ? "special" : "main") + slot.activity.id}
                    slot={slot}
                    departments={mine ? departments : undefined}
                    now={now}
                    onSelect={() =>
                      slot.special
                        ? setSpecialId(slot.special.id)
                        : show(slot.activity)
                    }
                  />
                ))}
              </ol>
            ) : (
              <EmptyState title="ยังไม่มีกิจกรรมในวันนี้" />
            )}
            {active && (
              <ScheduleDetailSheet
                key={active.id}
                activity={active}
                departments={mine ? departments : undefined}
                admin={admin}
                now={now}
                next={next}
                onNext={() => {
                  if (next) show(next);
                }}
                onClose={() => select(undefined)}
              />
            )}
            {special && (
              <Sheet
                open
                title="กิจกรรมพิเศษ"
                onClose={() => setSpecialId(undefined)}
              >
                <h3>{special.title}</h3>
                <p>{special.details}</p>
                <p>
                  {special.points} คะแนน · ปิดรับ {formatWhen(special.closesAt)}
                </p>
              </Sheet>
            )}
            {admin && (
              <Note>
                ทีมงานเห็นเฉพาะกิจกรรมที่เผยแพร่แล้ว · ลูกค่ายไม่เห็นตาราง
              </Note>
            )}
          </>
        )}
      </Async>
    </Page>
  );
}
