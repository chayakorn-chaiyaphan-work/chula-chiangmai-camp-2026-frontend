import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe, useSession } from "../auth/SessionProvider";
import { resolveRole } from "../auth/role";
import { apiBaseUrl } from "../api/client";
import { endpoints } from "../api/endpoints";
import { inPreview } from "../api/preview";
import { Note } from "../components/ui";

export function LiveUpdates() {
  const client = useQueryClient();
  const role = resolveRole(useMe());
  const { refreshProfile } = useSession();
  useEffect(() => {
    if (inPreview() || !window.EventSource) return;
    const events = new EventSource(apiBaseUrl + "/score-events", {
      withCredentials: true,
    });
    events.onmessage = event => {
      if (event?.data === "settings") {
        void refreshProfile().catch(() => undefined);
      }
      void client.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey.some((key) =>
            [
              "schedule",
              "special",
              "announcements",
              "faculty",
              "scoreboard",
              "group",
              "groups",
              "scores",
              "dashboard",
              "score-history",
              "home",
            ].includes(String(key)),
          ),
      });
    };
    return () => events.close();
  }, [client, role, refreshProfile]);
  return role === "participant" ? null : <Reminder admin={role === "admin"} />;
}

function Reminder({ admin }: { admin: boolean }) {
  const [now, setNow] = useState(Date.now);
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const { data } = useQuery({
    queryKey: [admin ? "admin" : "staff", "schedule"],
    queryFn: ({ signal }) =>
      admin
        ? endpoints.admin.activities(undefined, signal)
        : endpoints.schedule(undefined, signal),
    refetchInterval: 60000,
  });
  const next = data
    ?.filter((a) => {
      const delay = Date.parse(a.startsAt ?? "") - now;
      return (
        a.status === "published" &&
        delay > 0 &&
        delay <= 600000 &&
        !dismissed.includes(a.id + ":" + a.startsAt)
      );
    })
    .sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!))[0];
  if (!next) return null;
  return (
    <div role="status">
      <Note>
        {next.name} เริ่มในอีก{" "}
        {Math.ceil((Date.parse(next.startsAt!) - now) / 60000)} นาที
        <button
          className="ml-3 underline"
          onClick={() =>
            setDismissed([...dismissed, next.id + ":" + next.startsAt])
          }
        >
          ปิดเตือน
        </button>
      </Note>
    </div>
  );
}
