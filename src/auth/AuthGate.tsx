import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/ui";
import { homePath, resolveRole, type AppRole } from "./role";
import { useSession } from "./SessionProvider";

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, error, retry } = useSession();
  if (status === "loading") return <LoadingState label="กำลังเชื่อมต่อกับ LINE…" />;
  if (status === "error") {
    return <ErrorState title="เข้าสู่ระบบไม่สำเร็จ" message={error?.message || "ลองใหม่อีกครั้ง"} onRetry={retry} />;
  }
  return children;
}

/** Participants who have not linked their camper code must go to /link first. */
export function LinkGuard({ children }: { children: ReactNode }) {
  const { profile } = useSession();
  const location = useLocation();
  if (profile && location.pathname.replace(/\/+$/, "") === "/link") {
    const role = resolveRole(profile);
    if (profile.linked || role !== "participant") return <Navigate to={homePath(role)} replace />;
  }
  if (profile && resolveRole(profile) === "participant" && profile.linked === false && location.pathname !== "/link") {
    return <Navigate to="/link" replace />;
  }
  return children;
}

/** Only lets the listed roles in; everyone else is sent to their own home. UX only. */
export function RoleGuard({ allow, children }: { allow: AppRole[]; children: ReactNode }) {
  const { profile } = useSession();
  if (!profile) return null;
  const role = resolveRole(profile);
  if (!allow.includes(role)) return <Navigate to={homePath(role)} replace />;
  return children;
}

export function RoleHome() {
  const { profile } = useSession();
  if (!profile) return null;
  return <Navigate to={homePath(resolveRole(profile))} replace />;
}
