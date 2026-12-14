import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { CalendarDays, ClipboardCheck, House, Phone, PhoneCall, Settings, Sparkles, Trophy, UserRound, UsersRound } from "lucide-react";
import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { endpoints } from "../api/endpoints";
import { errorMessage } from "../api/errors";
import { resolveRole, type AppRole } from "../auth/role";
import { useMe, useSession } from "../auth/SessionProvider";
import { Avatar, Button, Note, Sheet, TopBar } from "../components/ui";

interface Tab { to: string; label: string; icon: typeof House; end?: boolean }

const TABS: Record<AppRole, Tab[]> = {
  participant: [
    { to: "/home", label: "หน้าหลัก", icon: House },
    { to: "/special", label: "กิจกรรมพิเศษ", icon: Sparkles },
    { to: "/scoreboard", label: "อันดับ", icon: Trophy },
    { to: "/group", label: "กลุ่ม", icon: UsersRound },
    { to: "/me", label: "ฉัน", icon: UserRound },
  ],
  mentor: [
    { to: "/staff", label: "หน้าหลัก", icon: House, end: true },
    { to: "/staff/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/staff/my-group", label: "น้องในกลุ่ม", icon: UsersRound },
    { to: "/staff/directory", label: "รายชื่อ", icon: ClipboardCheck },
    { to: "/staff/me", label: "ฉัน", icon: UserRound },
  ],
  activity: [
    { to: "/staff", label: "หน้าหลัก", icon: House, end: true },
    { to: "/staff/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/staff/special", label: "กิจกรรมพิเศษ", icon: Sparkles },
    { to: "/staff/directory", label: "รายชื่อ", icon: ClipboardCheck },
    { to: "/staff/me", label: "ฉัน", icon: UserRound },
  ],
  admin: [
    { to: "/admin", label: "หน้าหลัก", icon: House, end: true },
    { to: "/admin/schedule", label: "ตาราง", icon: CalendarDays },
    { to: "/admin/groups", label: "ทุกกลุ่ม", icon: UsersRound },
    { to: "/admin/manage", label: "จัดการ", icon: Settings },
  ],
};

const ShellContext = createContext<{ role: AppRole; openEmergency: () => void }>({ role: "participant", openEmergency: () => undefined });

// eslint-disable-next-line react-refresh/only-export-components
export function useShell() {
  return useContext(ShellContext);
}

export function Shell() {
  const me = useMe();
  const role = resolveRole(me);
  const [emergency, setEmergency] = useState(false);
  return (
    <ShellContext.Provider value={{ role, openEmergency: () => setEmergency(true) }}>
      <div className="app">
        <ViewAsBar />
        <Outlet />
        <nav className="tabbar" aria-label="เมนูหลัก">
          {TABS[role].map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx("tab", isActive && "is-active")}>
              <span className="tab__icon"><Icon size={21} aria-hidden="true" /></span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {role === "participant" && <EmergencySheet open={emergency} onClose={() => setEmergency(false)} />}
      </div>
    </ShellContext.Provider>
  );
}

/** Page frame: top bar + main content. Shows the SOS button on participant pages. */
export function Page({ title, back, action, children }: { title: string; back?: boolean | string; action?: ReactNode; children: ReactNode }) {
  const { role, openEmergency } = useShell();
  const me = useMe();
  const sos = role === "participant" && me.features?.emergencyButton !== false;
  return (
    <>
      <TopBar
        title={title}
        back={back}
        action={action ?? (sos ? (
          <button type="button" className="sos-button" onClick={openEmergency}><PhoneCall size={16} aria-hidden="true" /> ฉุกเฉิน</button>
        ) : undefined)}
      />
      <main className="app__main">{children}</main>
    </>
  );
}

function EmergencySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const group = useQuery({ queryKey: ["group", "me"], queryFn: ({ signal }) => endpoints.myGroup(signal), enabled: open });
  const mentor = group.data?.mentor;
  return (
    <Sheet open={open} onClose={onClose} title="ฉุกเฉิน">
      <Note tone="danger">ถ้าอันตรายถึงชีวิต โทร 1669 (เจ็บป่วยฉุกเฉิน) หรือ 191 (เหตุด่วน) ทันที</Note>
      {group.isPending && <p className="muted">กำลังโหลดเบอร์พี่กลุ่ม…</p>}
      {group.error && <Note tone="danger">{errorMessage(group.error)}</Note>}
      {mentor && (
        <div className="card card--pad" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar src={mentor.pictureUrl} name={mentor.nickname || mentor.name} size="large" />
          <div style={{ flex: 1 }}>
            <strong>{mentor.nickname || mentor.name}</strong>
            <p className="muted" style={{ fontSize: 13 }}>พี่กลุ่มของน้อง · {mentor.phone}</p>
          </div>
        </div>
      )}
      {mentor?.phone && (
        <a className="button button--danger" href={`tel:${mentor.phone.replace(/[^\d+]/g, "")}`}>
          <Phone size={18} aria-hidden="true" /> <span>โทรหาพี่กลุ่ม</span>
        </a>
      )}
      <Button variant="secondary" onClick={onClose}>ปิด</Button>
    </Sheet>
  );
}

function ViewAsBar() {
  const { profile, refreshProfile } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (!profile?.impersonating) return null;
  const exit = async () => {
    setBusy(true);
    try {
      await endpoints.admin.exitViewAs();
      await refreshProfile();
      navigate("/admin/view-as", { replace: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="viewas-bar" role="status">
      <span>กำลังดูแบบ: {profile.impersonating.displayName} (อ่านอย่างเดียว)</span>
      <button type="button" onClick={exit} disabled={busy}>ออก</button>
    </div>
  );
}

/** Used by pages that need to know whether editing controls should be disabled. */
// eslint-disable-next-line react-refresh/only-export-components
export function useReadOnly(): boolean {
  const { profile } = useSession();
  return Boolean(profile?.impersonating);
}
