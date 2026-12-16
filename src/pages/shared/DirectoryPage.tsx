import { useQuery } from "@tanstack/react-query";
import { Pencil, ShieldCheck } from "lucide-react";
import { useDeferredValue } from "react";
import { useSearchParams } from "react-router-dom";
import { endpoints } from "../../api/endpoints";
import type { Department, DirectoryItem, DirectoryTag } from "../../api/types";
import { DEPARTMENT_LABEL, TAG_LABEL } from "../../api/types";
import { Async, Card, Chip, ChipSelect, Chips, EmptyState, Note, Pill, SearchInput, Segmented } from "../../components/ui";
import { Page } from "../../layouts/Shell";
import { useMe } from "../../auth/SessionProvider";
import { PersonRow } from "./people";

type View = "all" | "participant" | "staff";
const TAGS: Record<View, DirectoryTag[]> = {
  all: ["halal", "vegetarian", "food_allergy", "medical_condition", "drug_allergy"],
  participant: ["halal", "vegetarian", "seafood_allergy", "nut_allergy", "food_allergy", "medical_condition", "drug_allergy"],
  staff: ["halal", "vegetarian", "food_allergy", "medical_condition", "drug_allergy"],
};

/** 2.7–2.9 / 3.5 (read-only) and 4.22 (admin, rows open edit pages). Filters live in the URL. */
export function DirectoryPage({ admin = false }: { admin?: boolean }) {
  const [params, setParams] = useSearchParams();
  const view = (["participant", "staff"].includes(params.get("view") ?? "") ? params.get("view") : "all") as View;
  const me = useMe();
  const detailed = admin || me.staff?.departments?.some(d => d === "GROUP" || d === "ACTIVITY");
  const tags = !detailed ? [] : (params.get("tags") ?? "").split(",").filter(Boolean) as DirectoryTag[];
  const department = (params.get("department") || "") as Department | "";
  const q = params.get("q") ?? "";
  const deferredQ = useDeferredValue(q);

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    setParams(next, { replace: true });
  };
  const toggleTag = (t: DirectoryTag) => set({ tags: (tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]).join(",") });

  const query = useQuery({
    queryKey: ["directory", me.user?.id, detailed, view, tags.join(","), department, deferredQ],
    queryFn: ({ signal }) => endpoints.directory({ type: view, tags, department: view === "staff" ? department || undefined : undefined, q: deferredQ || undefined }, signal),
  });

  const linkFor = (item: DirectoryItem) => {
    if (!detailed) return undefined;
    if (admin) return `/admin/directory/${item.type === "staff" ? "staff" : "participant"}/${item.id}`;
    return item.type === "staff" ? `/staff/staff/${item.id}` : `/staff/participants/${item.id}`;
  };

  return (
    <Page title="รายชื่อ" back={admin ? "/admin/manage" : undefined}>
      <Segmented label="มุมมอง" value={view} onChange={(v) => set({ view: v === "all" ? "" : v, tags: "", department: "" })} options={[{ value: "all", label: "รวมทั้งค่าย" }, { value: "participant", label: "น้อง" }, { value: "staff", label: "Staff" }]} />
      <SearchInput value={q} onChange={(v) => set({ q: v })} placeholder={view === "staff" ? "ค้นหาชื่อพี่ หรือฝ่าย" : view === "participant" ? "ค้นหาชื่อน้อง หรือกลุ่ม" : "ค้นหาชื่อ กลุ่ม หรือฝ่าย"} />
      <Chips wrap>
        <Chip on={!tags.length} onClick={() => set({ tags: "" })}>ทั้งหมด {query.data?.total ?? ""}</Chip>
        {detailed && TAGS[view].map((t) => (
          <Chip key={t} on={tags.includes(t)} onClick={() => toggleTag(t)}>{TAG_LABEL[t]} {query.data?.counts?.[t] ?? ""}</Chip>
        ))}
        {view === "staff" && (
          <ChipSelect label="ฝ่าย" value={department} onChange={(v) => set({ department: v })} options={[{ value: "", label: "ทั้งหมด" }, ...Object.entries(DEPARTMENT_LABEL).map(([value, label]) => ({ value, label }))]} />
        )}
      </Chips>
      <Async query={query}>
        {(data) => (
          <>
            {view === "all" && data.mealSummary && (
              <Card pad tone="dark">
                <span style={{ fontSize: 13, color: "var(--text-on-dark-muted)" }}>อาหารต่อมื้อ (คนที่อยู่ในค่ายตอนนี้)</span>
                <div className="stats stats--2">
                  {([["halal", "ฮาลาล"], ["vegetarian", "มังสวิรัติ"], ["foodAllergy", "แพ้อาหาร"], ["normal", "ปกติ"]] as const).map(([k, label]) => {
                    const m = data.mealSummary?.[k];
                    return m ? <div key={k} className="stat stat--dark"><strong>{m.total} ที่</strong><span>{label} · น้อง {m.participants} · พี่ {m.staff}</span></div> : null;
                  })}
                </div>
              </Card>
            )}
            {tags.length > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="muted" style={{ fontSize: 13 }}>พบ {data.items?.length ?? 0} คน · {tags.map((t) => TAG_LABEL[t]).join(", ")}</span>
                <Pill onClick={() => set({ tags: "" })}>ล้างตัวกรอง</Pill>
              </div>
            )}
            {(data.items ?? []).length ? (
              <div className="card list">{(data.items ?? []).map((item) => <PersonRow key={`${item.type}-${item.id}`} item={item} to={linkFor(item)} />)}</div>
            ) : <EmptyState title="ไม่พบรายชื่อตามตัวกรองนี้" />}
          </>
        )}
      </Async>
      {!detailed ? null : admin
        ? <Note icon={<Pencil size={16} />}>Admin แตะชื่อเพื่อดูและแก้ไขข้อมูล · ระบบบันทึกทุกการแก้ไข</Note>
        : <Note icon={<ShieldCheck size={16} />}>ข้อมูลศาสนาและสุขภาพใช้เพื่อจัดอาหารและดูแลความปลอดภัยเท่านั้น · การเปิดดูรายละเอียดถูกบันทึก</Note>}
    </Page>
  );
}
