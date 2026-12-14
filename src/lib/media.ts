import { useSyncExternalStore } from "react";

/** Admin switches to the desktop layout (sidebar + panes) from this width. Matches Figma "v3 · Desktop" (1440 × 900). */
export const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const snapshot = () => typeof window !== "undefined" && Boolean(window.matchMedia?.(DESKTOP_QUERY).matches);

export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
