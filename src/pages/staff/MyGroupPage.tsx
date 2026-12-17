import { useQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";
import { useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import { Async, Chip, Chips, EmptyState, SearchInput } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { PersonRow } from "../shared/people";

export function MyGroupPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const attention = params.get("attention") === "1";
  const deferred = useDeferredValue(q);
  const query = useQuery({
    queryKey: ["staff", "my-group", deferred, attention],
    queryFn: ({ signal }) => endpoints.myGroupParticipants({ q: deferred || undefined, attention: attention || undefined }, signal),
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  return (
    <Page title="น้องในกลุ่ม">
      <SearchInput value={q} onChange={(v) => set("q", v)} placeholder="ค้นหาชื่อ หรือชื่อเล่น" />
      <Chips>
        <Chip on={!attention} onClick={() => set("attention", "")}>ทั้งหมด</Chip>
        <Chip on={attention} onClick={() => set("attention", "1")}>ต้องระวัง</Chip>
      </Chips>
      <Async query={query}>
        {(items) => items.length ? (
          <div className="card list">{items.map((p) => <PersonRow key={p.id} item={p} to={`/staff/my-group/${p.id}?${params.toString()}`} />)}</div>
        ) : <EmptyState title="ไม่พบน้องตามเงื่อนไขนี้" />}
      </Async>
    </Page>
  );
}
