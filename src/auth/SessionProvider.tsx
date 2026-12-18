import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ApiError } from "../api/client";
import { endpoints } from "../api/endpoints";
import type { Me } from "../api/types";

type SessionStatus = "loading" | "authenticated" | "error";

interface SessionContextValue {
  status: SessionStatus;
  profile: Me | null;
  error: Error | null;
  refreshProfile: () => Promise<Me>;
  setProfile: (me: Me) => void;
  retry: () => void;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const loadLiff = async () => (await import("@line/liff")).default;

async function initLiff() {
  const liffId = import.meta.env.VITE_LIFF_ID?.trim();
  if (!liffId) {
    throw new Error("ยังไม่ได้ตั้งค่า VITE_LIFF_ID สำหรับสภาพแวดล้อมนี้");
  }
  const liff = await loadLiff();
  await liff.init({ liffId, withLoginOnExternalBrowser: true });
  return liff;
}

async function establishSession(): Promise<Me> {
  // LINE resolves menu destinations from liff.state even when /me already succeeds.
  const params = new URLSearchParams(window.location.search);
  const redirect = params.has("liff.state") || params.has("liffClientId");
  const initialized = redirect ? await initLiff() : undefined;
  try {
    return await endpoints.me();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      throw error;
    }
  }

  const liff = initialized ?? await initLiff();
  if (!liff.isLoggedIn()) {
    liff.login({ redirectUri: window.location.href });
    return new Promise<Me>(() => undefined);
  }

  const idToken = liff.getIDToken();
  if (!idToken) {
    throw new Error("LINE ไม่ส่ง ID token กลับมา ตรวจสอบ scope openid ของ LIFF");
  }

  try {
    await endpoints.login(idToken);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (liff.isInClient()) {
      throw new Error("เซสชัน LINE หมดอายุ กรุณาปิดหน้าต่างนี้แล้วเปิดลิงก์ค่ายใหม่จาก LINE", { cause: error });
    }
    // Clear only LIFF credentials. Retry starts a fresh login without an automatic redirect loop.
    liff.logout();
    throw new Error("เซสชัน LINE หมดอายุ กดลองอีกครั้งเพื่อเข้าสู่ระบบ LINE ใหม่", { cause: error });
  }
  return endpoints.me();
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [profile, setProfile] = useState<Me | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  const refreshProfile = useCallback(async () => {
    const next = await endpoints.me();
    setProfile(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    establishSession()
      .then((next) => {
        if (!active) return;
        setProfile(next);
        setStatus("authenticated");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof Error ? reason : new Error("เปิดแอปไม่สำเร็จ"));
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus("loading");
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  const logout = useCallback(async () => {
    await endpoints.logout();
    const liffId = import.meta.env.VITE_LIFF_ID?.trim();
    if (liffId) {
      const liff = await loadLiff();
      await liff.init({ liffId, withLoginOnExternalBrowser: true });
      if (liff.isInClient()) {
        liff.closeWindow();
        return;
      }
      if (liff.isLoggedIn()) liff.logout();
    }
    window.location.assign("/");
  }, []);

  const value = useMemo(
    () => ({ status, profile, error, refreshProfile, setProfile, retry, logout }),
    [status, profile, error, refreshProfile, retry, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

// This hook intentionally shares the provider module to keep session state private.
// eslint-disable-next-line react-refresh/only-export-components
export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}

/** The signed-in user; only call inside AuthGate. */
// eslint-disable-next-line react-refresh/only-export-components
export function useMe(): Me {
  const { profile } = useSession();
  if (!profile) throw new Error("useMe must be used after sign-in");
  return profile;
}
