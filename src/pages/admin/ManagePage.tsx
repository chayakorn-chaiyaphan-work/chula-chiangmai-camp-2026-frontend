import { useSearch } from "../../lib/useSearch";
import { adminGroupsQuery, adminDashboardQuery } from "../../api/queries";
import { useQuery } from "@tanstack/react-query";
import {
  Bell, CalendarDays, CircleCheck, ClipboardCheck, Clock, FileSpreadsheet, Navigation, Search, Settings, Sparkles,
  CircleAlert, Trophy, UserRound, UsersRound,
} from "lucide-react";
import { useState } from "react";
import { endpoints } from "../../api/endpoints";
import { Badge, GroupLabel, IconTile, List, Row, SearchInput, Stat, StatsGrid } from "../../components/ui";
import { Page } from "../../layouts/Shell";

interface Item { title: string; sub: string; to: string; icon: React.ReactNode; tone?: "pink" | "danger"; badgeKey?: "pending" }

const SECTIONS: Array<[string, Item[]]> = [
  ["บัญชี LINE", [{ title: "สถานะ LINE OA", sub: "การเชื่อมต่อและโควตารายเดือน", to: "/admin/line", icon: <Bell size={18} /> }, { title: "ยืนยันบัญชี", sub: "ตรวจคำขอของสตาฟและแอดมิน", to: "/admin/link-requests", icon: <UserRound size={18} /> }]],
  ["ระหว่างค่าย", [
    { title: "ตรวจหลักฐานกิจกรรมพิเศษ", sub: "อนุมัติ / ไม่อนุมัติ · ให้ส่งใหม่", to: "/admin/evidence", icon: <ClipboardCheck size={18} />, tone: "pink", badgeKey: "pending" },
    { title: "เช็คชื่อ", sub: "น้อง / staff · หลายรอบ · ยกเลิกที่เช็คผิด", to: "/admin/checkin", icon: <CircleCheck size={18} /> },
    { title: "สถานะในค่าย", sub: "แก้สถานะทุกคน · ประวัติย้อนหลัง", to: "/admin/status", icon: <UsersRound size={18} /> },
    { title: "คะแนนกลุ่ม", sub: "ให้ / หัก / ยกเลิก · ปรับคะแนน · ซ่อนอันดับ · ล็อก", to: "/admin/scores/new", icon: <Trophy size={18} /> },
    { title: "ผลคณะของน้อง", sub: "ประกาศพร้อมกันทุกคน · นำเข้า / แก้ไขผล 3 คณะ", to: "/admin/faculty", icon: <Sparkles size={18} /> },
    { title: "กิจกรรม", sub: "กิจกรรมหลัก · กิจกรรมพิเศษ", to: "/admin/activities", icon: <CalendarDays size={18} /> },
    { title: "ประกาศและแจ้งเตือน", sub: "ปักหมุด · ประกาศบนเว็บถึงทุกคน / กลุ่ม / ฝ่าย", to: "/admin/announcements", icon: <Bell size={18} /> },
  ]],
  ["ข้อมูล", [
    { title: "คนและกลุ่ม", sub: "นำเข้า Excel · แก้ข้อมูล · ย้ายกลุ่ม · พี่กลุ่ม", to: "/admin/people", icon: <UsersRound size={18} /> },
    { title: "บัญชีและสิทธิ์", sub: "ฝ่าย staff · ตั้ง admin · รหัส · ปลดผูก LINE", to: "/admin/accounts", icon: <UserRound size={18} /> },
    { title: "รายชื่อทั้งค่าย", sub: "ดู / แก้ข้อมูลน้องและ staff ทุกคน", to: "/admin/directory", icon: <Search size={18} /> },
    { title: "รายงานและส่งออก", sub: "คะแนน · รายชื่อ · อาหารต่อมื้อ · แพ้ยา/โรค", to: "/admin/reports", icon: <FileSpreadsheet size={18} /> },
  ]],
  ["ระบบ", [
    { title: "ตัวอย่างตามบทบาท", sub: "ดูแบบน้อง / พี่กลุ่ม / พี่กิจกรรม", to: "/admin/view-as", icon: <Navigation size={18} /> },
    { title: "บันทึกการเข้าดูและแก้ไข", sub: "ใครดูข้อมูลใคร · ใครแก้อะไร เมื่อไร", to: "/admin/audit", icon: <Clock size={18} /> },
    { title: "ตั้งค่าค่าย", sub: "วันเวลา · เบอร์ฉุกเฉิน · เปิด/ปิดฟีเจอร์", to: "/admin/settings", icon: <Settings size={18} /> },
    { title: "ปิดค่ายและข้อมูลส่วนตัว", sub: "ปิดระบบ · ลบ/ปิดการเข้าถึงข้อมูลส่วนตัว", to: "/admin/close", icon: <CircleAlert size={18} />, tone: "danger" },
  ]],
];

/** 4.1 — every admin menu, plus search over menus and people/groups. */
export function ManagePage() {
  const [q, setQ] = useState("");
  const deferred = useSearch(q.trim());
  const dashboard = useQuery(adminDashboardQuery);
  const groups = useQuery(adminGroupsQuery);
  const hits = useQuery({ queryKey: ["admin", "search", deferred], queryFn: ({ signal }) => endpoints.admin.search(deferred, signal), enabled: deferred.length >= 2 });
  const pending = dashboard.data?.pendingSubmissions ?? 0;
  const needle = deferred.toLowerCase();
  const menuHits = needle ? SECTIONS.flatMap(([, items]) => items).filter((i) => `${i.title} ${i.sub}`.toLowerCase().includes(needle)) : [];
  const participants = (groups.data ?? []).reduce((s, g) => s + (g.participantCount ?? 0), 0);

  const renderItem = (i: Item) => (
    <Row key={i.to} lead={<IconTile tone={i.tone}>{i.icon}</IconTile>} title={i.title} sub={i.sub} to={i.to} trail={i.badgeKey && pending ? <Badge tone="danger">{pending}</Badge> : undefined} />
  );
  const hitLink = (type?: string, id?: string) => (type === "group" ? `/admin/groups/${id}` : type === "staff" ? `/admin/staff/${id}/edit` : `/admin/participants/${id}/edit`);

  return (
    <Page title="จัดการ">
      <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเมนู ชื่อน้อง ชื่อพี่ หรือกลุ่ม" />
      {needle ? (
        <>
          {menuHits.length > 0 && <><GroupLabel>เมนู</GroupLabel><List>{menuHits.map(renderItem)}</List></>}
          {deferred.length >= 2 && (
            <>
              <GroupLabel>คนและกลุ่ม</GroupLabel>
              {hits.isPending ? <p className="muted">กำลังค้นหา…</p> : (hits.data ?? []).length ? (
                <List>
                  {(hits.data ?? []).map((h) => <Row key={`${h.type}-${h.id}`} title={h.title} sub={h.subtitle} to={hitLink(h.type, h.id)} trail={<Badge tone="muted">{h.type === "group" ? "กลุ่ม" : h.type === "staff" ? "staff" : "น้อง"}</Badge>} />)}
                </List>
              ) : <p className="muted">ไม่พบคนหรือกลุ่มที่ตรงกับ “{deferred}”</p>}
            </>
          )}
        </>
      ) : (
        <>
          <StatsGrid>
            <Stat value={groups.data?.length ?? "-"} label="กลุ่ม" />
            <Stat value={participants || "-"} label="ลูกค่าย" />
            <Stat tone="pink" value={pending} label="รอตรวจ" />
          </StatsGrid>
          {SECTIONS.map(([label, items]) => (
            <div key={label} style={{ display: "grid", gap: 8 }}>
              <GroupLabel>{label}</GroupLabel>
              <List>{items.map(renderItem)}</List>
            </div>
          ))}
        </>
      )}
    </Page>
  );
}
