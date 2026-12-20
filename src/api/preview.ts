// Only the lazy admin module contains example profiles and mock responses.
type Example = import("./previewExample").Example;
export let previewData: typeof import("./previewExample").previewData;
let current: Example | undefined;

export function activatePreview(role: Example, handler: typeof previewData) {
  current = role;
  previewData = handler;
}

export function logPreview(event: "enter" | "exit", role = current) {
  if (!role) return;
  const base = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
  void fetch(`${base}/admin/preview-log/${event}/${role}`, {method:"POST", credentials:"include", keepalive:true,headers:{"Content-Type":"application/json"},body:"{}"}).catch(() => undefined);
}
export function inPreview() { return Boolean(current); }
