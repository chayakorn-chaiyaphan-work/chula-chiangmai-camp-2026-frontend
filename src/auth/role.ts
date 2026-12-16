import type { Department, Me } from "../api/types";

export type AppRole = "participant" | "staff" | "mentor" | "activity" | "admin";

/**
 * Decide which shell (tabs) a user gets. UX only — the backend enforces permissions.
 * Staff in both GROUP and ACTIVITY currently get the activity shell (open question in docs).
 */
export function resolveRole(me: Me): AppRole {
  const role = me.impersonating?.role ?? me.user?.role;
  if (role === "admin" && !me.impersonating) return "admin";
  if (role === "participant") return "participant";
  const departments = me.staff?.departments ?? [];
  if (departments.includes("ACTIVITY")) return "activity";
  return departments.includes("GROUP") ? "mentor" : "staff";
}

export function hasDepartment(me: Me, department: Department): boolean {
  return (me.staff?.departments ?? []).includes(department);
}

export function homePath(role: AppRole): string {
  switch (role) {
    case "participant":
      return "/home";
    case "admin":
      return "/admin";
    default:
      return "/staff";
  }
}

/** True while an admin is viewing the app as someone else (read-only). */
export function isViewingAs(me: Me): boolean {
  return Boolean(me.impersonating);
}
