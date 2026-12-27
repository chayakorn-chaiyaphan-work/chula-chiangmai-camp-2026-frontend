import { PhoneLink } from "../components/PhoneLink";
import { UserCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Bell, CalendarDays, ChevronLeft, CircleCheck, ClipboardCheck, HeartHandshake, Hourglass, House, LogOut, MapPin, Phone, Settings, Sparkles, Trophy, UserRound, UsersRound, X } from "lucide-react";
import { createContext, Suspense, useContext, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { endpoints } from "../api/endpoints";
import { myGroupQuery } from "../api/queries";
import { MentorList } from "../components/MentorList";
import { errorMessage } from "../api/errors";
import { LiveUpdates } from "./LiveUpdates";
import { resolveRole, type AppRole } from "../auth/role";
import { useMe, useSession } from "../auth/SessionProvider";
import { Avatar, Button, LoadingState, Note, Sheet, TopBar } from "../components/ui";
import { inPreview, logPreview } from "../api/preview";
import { useIsDesktop } from "../lib/media";

interface Tab { to: string; label: string; icon: typeof House; end?: boolean }

const TABS: Record<AppRole, Tab[]> = {
  participant: [
    { to: "/home", label: "หน้าหลัก", icon: House },
    { to: "/special", label: "กิจกรรม", icon: Sparkles },
    { to: "/scoreboard", label: "อันดับ", icon: Trophy },
    { to: "/group", label: "กลุ่ม", icon: UsersRound },
    { to: "/map", label: "แผนที่", icon: MapPin },
    { to: "/me", label: "ฉัน", icon: UserRound },
  ],
  staff: [
    { to: "/staff", label: "หน้าหลัก", icon: House, end: true },
    { to: "/staff/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/staff/directory", label: "รายชื่อ", icon: ClipboardCheck },
    { to: "/map", label: "แผนที่", icon: MapPin },
    { to: "/staff/me", label: "ฉัน", icon: UserRound },
  ],
  mentor: [
    { to: "/staff", label: "หน้าหลัก", icon: House, end: true },
    { to: "/staff/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/staff/my-group", label: "คนในกลุ่ม", icon: UsersRound },
    { to: "/staff/scoreboard", label: "อันดับ", icon: Trophy },
    { to: "/staff/directory", label: "รายชื่อ", icon: ClipboardCheck },
    { to: "/map", label: "แผนที่", icon: MapPin },
    { to: "/staff/me", label: "ฉัน", icon: UserRound },
  ],
  activity: [
    { to: "/staff", label: "หน้าหลัก", icon: House, end: true },
    { to: "/staff/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/staff/special", label: "กิจกรรม", icon: Sparkles },
    { to: "/staff/scoreboard", label: "อันดับ", icon: Trophy },
    { to: "/staff/directory", label: "รายชื่อ", icon: ClipboardCheck },
    { to: "/map", label: "แผนที่", icon: MapPin },
    { to: "/staff/me", label: "ฉัน", icon: UserRound },
  ],
  admin: [
    { to: "/admin", label: "หน้าหลัก", icon: House, end: true },
    { to: "/admin/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/admin/activities", label: "กิจกรรม", icon: Sparkles },
    { to: "/admin/groups", label: "ทุกกลุ่ม", icon: UsersRound },
    { to: "/admin/directory", label: "รายชื่อ", icon: ClipboardCheck },
    { to: "/map", label: "แผนที่", icon: MapPin },
    { to: "/admin/manage", label: "จัดการ", icon: Settings },
  ],
};

/** Desktop sidebar for admin (Figma "v3 · Desktop · Admin"). `match` = path prefixes that keep the item highlighted. */
const DESK_NAV: Array<{ to: string; label: string; icon: typeof House; match: string[]; end?: boolean }> = [
  { to: "/admin", label: "หน้าหลัก", icon: House, match: [], end: true },
  { to: "/admin/link-requests", label: "ยืนยันบัญชี", icon: UserCheck, match: ["/admin/link-requests"] },
  { to: "/admin/directory", label: "รายชื่อทั้งค่าย", icon: UsersRound, match: ["/admin/directory", "/admin/participants", "/admin/staff"] },
  { to: "/admin/people", label: "คนและกลุ่ม", icon: HeartHandshake, match: ["/admin/people", "/admin/groups", "/admin/import"] },
  { to: "/admin/checkin", label: "เช็คชื่อ", icon: CircleCheck, match: ["/admin/checkin"] },
  { to: "/admin/status", label: "สถานะในค่าย", icon: MapPin, match: ["/admin/status"] },
  { to: "/admin/schedule", label: "ตาราง", icon: CalendarDays, match: ["/admin/schedule"] },
  { to: "/admin/activities", label: "กิจกรรม", icon: Sparkles, match: ["/admin/activities"] },
  { to: "/admin/evidence", label: "ตรวจหลักฐาน", icon: ClipboardCheck, match: ["/admin/evidence"] },
  { to: "/admin/scores/new", label: "คะแนนกลุ่ม", icon: Trophy, match: ["/admin/scores"] },
  { to: "/admin/faculty", label: "ผลคณะ", icon: Hourglass, match: ["/admin/faculty"] },
  { to: "/admin/announcements", label: "ประกาศ", icon: Bell, match: ["/admin/announcements"] },
  { to: "/map", label: "แผนที่", icon: MapPin, match: ["/map"] },
  { to: "/admin/manage", label: "จัดการระบบ", icon: Settings, match: ["/admin/manage", "/admin/accounts", "/admin/reports", "/admin/view-as", "/admin/audit", "/admin/settings", "/admin/close"] },
];

const ShellContext = createContext<{ role: AppRole; openEmergency: () => void; desk: boolean }>({ role: "participant", openEmergency: () => undefined, desk: false });

/** Set by <Split> around the right-hand pane: pages rendered inside it draw as a pane, not a full page. */
const PaneContext = createContext<{ closeTo?: string } | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useShell() {
  return useContext(ShellContext);
}

export function Shell() {
  const me = useMe();
  const role = resolveRole(me);
  const isDesktop = useIsDesktop();
  const [emergency, setEmergency] = useState(false);
  const desk = role === "admin" && isDesktop;
  return (
    <ShellContext.Provider value={{ role, openEmergency: () => setEmergency(true), desk }}>
      {desk ? <DeskShell /> : (
        <div className="app">
          <ViewAsBar />
          <LiveUpdates />
          <Outlet />
          <nav className="tabbar" aria-label="เมนูหลัก">
            {TABS[role].filter(tab => tab.to !== "/special" || me.features?.specialActivities !== false).map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx("tab", isActive && "is-active")}>
                <span className="tab__icon"><Icon size={21} aria-hidden="true" /></span>
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      )}
      {me.features?.emergencyButton !== false && <EmergencySheet open={emergency} onClose={() => setEmergency(false)} />}
    </ShellContext.Provider>
  );
}

function DeskShell() {
  const me = useMe();
  const { logout } = useSession();
  const { pathname } = useLocation();
  const name = me.staff?.profile?.nickname ? `พี่${me.staff.profile.nickname}` : me.user?.displayName ?? "Admin";
  const isActive = (item: (typeof DESK_NAV)[number]) => (item.end ? pathname === item.to || pathname === `${item.to}/` : item.match.some((p) => pathname === p || pathname.startsWith(`${p}/`)));
  return (
    <div className="desk">
      <aside className="desk__side">
        <div className="desk__brand"><strong>CUCM 26</strong><span>ค่ายจุฬาฯ-เชียงใหม่ · Admin</span></div>
        <nav className="desk__nav" aria-label="เมนูหลัก">
          {DESK_NAV.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} className={clsx("desk__link", active && "is-active")} aria-current={active ? "page" : undefined}>
                <Icon size={20} aria-hidden="true" /><span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="desk__me">
          <Avatar src={me.user?.pictureUrl} name={name} tone="pink" />
          <div><strong>{name}</strong><span>ทีมจัดค่าย · admin</span></div>
          <button type="button" onClick={() => void logout()} aria-label="ออกจากระบบ" title="ออกจากระบบ"><LogOut size={18} aria-hidden="true" /></button>
        </div>
      </aside>
      <div className="desk__content">
        <ViewAsBar />
        <LiveUpdates />
        <Outlet />
      </div>
    </div>
  );
}

/** Keep the list mounted while a selected detail opens on desktop. */
export function Split({ list, detail, closeTo }: { list: ReactNode; detail?: ReactNode; closeTo?: string }) {
  if (!useIsDesktop()) return <>{detail ?? list}</>;
  return (
    <div className={detail ? "desk-split" : undefined}>
      <div className="desk-split__list"><Suspense fallback={<LoadingState />}>{list}</Suspense></div>
      {detail && <aside className="desk-split__pane">
        <PaneContext.Provider value={{ closeTo }}>
          <Suspense fallback={<div className="pane"><LoadingState /></div>}>{detail}</Suspense>
        </PaneContext.Provider>
      </aside>}
    </div>
  );
}

function DeskBack({ back }: { back: boolean | string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="topbar__back" aria-label="ย้อนกลับ" onClick={() => (typeof back === "string" ? navigate(back) : navigate(-1))}>
      <ChevronLeft size={22} />
    </button>
  );
}

/** Page frame: top bar + main content (mobile), header + wide main (admin desktop), or a side pane inside <Split>. */
export function Page({ title, subtitle, back, action, children }: { title: string; subtitle?: ReactNode; back?: boolean | string; action?: ReactNode; children: ReactNode }) {
  const { openEmergency, desk } = useShell();
  const pane = useContext(PaneContext);
  const me = useMe();
  const { pathname } = useLocation();
  // On desktop the sidebar replaces "back" for top-level admin pages; detail/edit pages keep it.
  const deskBack = back && !DESK_NAV.some((i) => i.to === pathname || i.match.includes(pathname)) && !["/admin/groups", "/admin/accounts", "/admin/scores/history", "/admin/scores/adjust", "/admin/import", "/admin/reports", "/admin/view-as", "/admin/audit", "/admin/settings", "/admin/close"].includes(pathname);
  if (pane) {
    return (
      <section className="pane" aria-label={title}>
        <header className="pane__head">
          <h2>{title}</h2>
          {action}
          {pane.closeTo && <Link to={pane.closeTo} className="topbar__back" aria-label="ปิด"><X size={20} /></Link>}
        </header>
        {children}
      </section>
    );
  }
  const sos = me.features?.emergencyButton !== false && (
    <button type="button" className="sos-button" aria-label="ฉุกเฉิน" onClick={openEmergency}>
      <Phone size={16} aria-hidden="true" />
      {(desk || !action) && "ฉุกเฉิน"}
    </button>
  );
  if (desk) {
    return (
      <>
        <header className="desk-head">
          {deskBack && <DeskBack back={back} />}
          <div className="desk-head__title"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
          {action}
          {sos}
        </header>
        <main className="desk-main">{children}</main>
      </>
    );
  }
  return (
    <>
      <TopBar title={title} back={back} action={<>{action}{sos}</>} />
      <main className="app__main">
        {subtitle && <p className="muted" style={{ fontSize: 13 }}>{subtitle}</p>}
        {children}
      </main>
    </>
  );
}

function EmergencySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const participant = useShell().role === "participant";
  const group = useQuery({ ...myGroupQuery, enabled: open && participant });
  const staff = useQuery({
    queryKey: ["staff", "emergency"],
    queryFn: ({ signal }) => endpoints.staffEmergency(signal),
    enabled: open && !participant,
    refetchOnMount: "always",
    staleTime: 0,
  });
  const contacts = participant ? group : staff;
  return (
    <Sheet open={open} onClose={onClose} title="ฉุกเฉิน">
      {inPreview() && <Note>โหมดจำลองปิดการโทรออกทุกเบอร์</Note>}
      <PhoneLink phone="1669" variant="emergency" label="โทร 1669 · เจ็บป่วยฉุกเฉิน" />
      <PhoneLink phone="191" variant="emergency" label="โทร 191 · เหตุด่วนเหตุร้าย" />
      {contacts.data?.emergencyNurses?.map(({ name, label, phone }) => (
        <PhoneLink key={label} phone={phone} variant="emergency" label={`โทรพยาบาล ${name} (${label}) · ${phone}`} />
      ))}
      {contacts.data?.emergencyPhones?.map((phone, i) => (
        <PhoneLink key={i} phone={phone} variant="emergency" label={`โทรประธานค่าย ${i + 1} · ${phone}`} />
      ))}
      {contacts.isPending && <p className="muted">กำลังโหลดเบอร์ฉุกเฉิน…</p>}
      {contacts.error && <Note tone="danger">{errorMessage(contacts.error)}</Note>}
      {participant && group.data && <MentorList group={group.data} />}
      <Button variant="secondary" onClick={onClose}>ปิด</Button>
    </Sheet>
  );
}

function ViewAsBar() {
  const { profile } = useSession();
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = bar.current;
    const shell = node?.parentElement;
    if (!node || !shell) return;
    // The banner can wrap when the viewport narrows or text is enlarged.
    const measure = () => shell.style.setProperty("--preview-height", node.offsetHeight + "px");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      shell.style.removeProperty("--preview-height");
    };
  }, [profile?.impersonating]);
  if (!profile?.impersonating) return null;
  return (
    <div ref={bar} className="viewas-bar" role="status">
      <span>{profile.impersonating.displayName} · บุคคลจำลอง · ไม่บันทึกลงระบบจริง</span>
      <button type="button" onClick={() => { logPreview("exit"); window.location.replace("/admin/view-as"); }}>ออก</button>
    </div>
  );
}

/** Used by pages that need to know whether editing controls should be disabled. */
// eslint-disable-next-line react-refresh/only-export-components
export function useReadOnly(action?: "activity" | "evidence"): boolean {
  const { profile } = useSession();
  return Boolean(profile?.impersonating) && !(action && inPreview());
}
