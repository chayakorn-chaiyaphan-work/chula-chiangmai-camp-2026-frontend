import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe, useSession } from "../auth/SessionProvider";
import { resolveRole } from "../auth/role";
import { apiBaseUrl } from "../api/client";
import { scheduleQuery, setConnected } from "../api/queries";
import { serverNow } from "../lib/time";
import { inPreview } from "../api/preview";
import { Note } from "../components/ui";

const scores = ["scoreboard", "group", "groups", "scores", "score-history", "dashboard", "home"];
const topics: Record<string, string[]> = {
  scores,
  schedule: ["schedule", "dashboard", "home"],
  news: ["announcements", "home"],
  faculty: ["faculty", "dashboard"],
  special: ["special", "submissions", "dashboard", "home"],
  approval: [...scores, "special", "submissions"],
  groups: [...scores, "directory", "presence"],
};
const all = Object.values(topics).flat();

export function LiveUpdates() {
  const client = useQueryClient();
  const role = resolveRole(useMe());
  const { refreshProfile } = useSession();
  useEffect(() => {
    if (inPreview() || !window.EventSource) return;
    const events = new EventSource(apiBaseUrl + "/score-events", {
      withCredentials: true,
    });
    events.onopen = () => setConnected(true);
    events.onerror = () => setConnected(false);
    events.onmessage = event => {
      const topic = event?.data;
      if (topic === "ready") return;
      if (topic === "settings") void refreshProfile().catch(() => undefined);
      const keys = topics[topic] ?? all;
      void client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey.some(key => keys.includes(String(key))),
      });
    };
    return () => {
      setConnected(false);
      events.close();
    };
  }, [client, role, refreshProfile]);
  return role === "participant" ? null : <Reminder admin={role === "admin"} />;
}

function Reminder({ admin }: { admin: boolean }) {
  const [now, setNow] = useState(serverNow);
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(serverNow()), 15000);
    return () => clearInterval(timer);
  }, []);
  const { data } = useQuery({
    ...scheduleQuery(admin),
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
