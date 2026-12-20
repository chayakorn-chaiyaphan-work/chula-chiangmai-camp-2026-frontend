import { useSearch } from "../../lib/useSearch";
import { useQuery } from "@tanstack/react-query";
import { useUrlFilters } from "../../lib/useUrlFilters";
import { useMe } from "../../auth/SessionProvider";
import { endpoints } from "../../api/endpoints";
import { Async, Chip, Chips, EmptyState, List, SearchInput, SectionTitle } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { PersonRow } from "../shared/people";

export function MyGroupPage() {
  const [params, set, q, setQuery] = useUrlFilters();
  const attention = params.get("attention") === "1";
  const deferred = useSearch(q);
  const { staff } = useMe();
  const groupId = staff?.groupId ?? staff?.profile?.group?.id;
  const query = useQuery({
    queryKey: ["staff", "my-group", groupId, deferred, attention],
    queryFn: async ({ signal }) => {
      const q = deferred || undefined;
      if (!groupId) return [];
      if (attention) return endpoints.myGroupParticipants({ q, attention: true }, signal);
      return (await endpoints.directory({ type: "all", groupId, q }, signal)).items ?? [];
    },
  });
  return (
    <Page title="คนในกลุ่ม">
      <SearchInput value={q} onChange={setQuery} placeholder="ค้นหาชื่อ หรือชื่อเล่น" />
      <Chips>
        <Chip on={!attention} onClick={() => set({ attention: "" })}>ทั้งหมด</Chip>
        <Chip on={attention} onClick={() => set({ attention: "1" })}>ต้องระวัง</Chip>
      </Chips>
      <Async query={query}>
        {(items) => {
          const mentors = items.filter(p => p.type === "staff" && p.departments?.includes("GROUP") && p.id !== staff?.profile?.id);
          const children = items.filter(p => p.type === "participant");
          if (!mentors.length && !children.length) return <EmptyState title={groupId ? "ไม่พบคนตามเงื่อนไขนี้" : "ยังไม่ได้รับมอบหมายกลุ่ม"} />;
          return (
            <>
              {[
                { title: "พี่กลุ่มคนอื่น", people: mentors, prefix: "staff/" },
                { title: "น้องในกลุ่ม", people: children, prefix: "" },
              ].map(({ title, people, prefix }) => people.length > 0 && (
                <section key={title}>
                  <SectionTitle title={`${title} (${people.length})`} />
                  <List>{people.map(p => <PersonRow key={p.id} item={p} to={`/staff/my-group/${prefix}${p.id}?${params}`} />)}</List>
                </section>
              ))}
            </>
          );
        }}
      </Async>
    </Page>
  );
}
