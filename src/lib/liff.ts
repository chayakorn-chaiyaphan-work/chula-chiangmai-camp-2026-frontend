async function initialize() {
  const liffId = import.meta.env.VITE_LIFF_ID?.trim();
  if (!liffId) throw new Error("ยังไม่ได้ตั้งค่า LIFF");
  const liff = (await import("@line/liff")).default;
  await liff.init({ liffId, withLoginOnExternalBrowser: true });
  return liff;
}

let ready: ReturnType<typeof initialize> | undefined;
export function initLiff() {
  return ready ??= initialize().catch(error => {
    ready = undefined;
    throw error;
  });
}
