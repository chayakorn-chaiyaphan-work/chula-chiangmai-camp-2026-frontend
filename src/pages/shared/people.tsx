import type { DirectoryItem, DirectoryTag } from "../../api/types";
import { DEPARTMENT_LABEL, TAG_LABEL } from "../../api/types";
import { Avatar, Badge, Row } from "../../components/ui";

const SHORT_TAG: Record<DirectoryTag, string> = {
  ...TAG_LABEL,
  halal: "อิสลาม",
  seafood_allergy: "แพ้อาหารทะเล",
};

export function TagBadges({ tags }: { tags?: DirectoryTag[] }) {
  if (!tags?.length) return null;
  return (
    <span style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
      {tags.map((t) => <Badge key={t} tone={t === "medical_condition" || t === "drug_allergy" ? "pink" : "gold"}>{SHORT_TAG[t]}</Badge>)}
    </span>
  );
}

/** One person in a directory list — never shows phone numbers (only detail pages do). */
export function PersonRow({ item, to }: { item: DirectoryItem; to?: string }) {
  const staff = item.type === "staff";
  const where = staff
    ? (item.departments ?? []).map((d) => DEPARTMENT_LABEL[d]).join(", ") + (item.groupName ? ` · ${item.groupName}` : "")
    : item.groupName;
  return (
    <Row
      lead={<Avatar src={item.pictureUrl} name={item.nickname || item.name} size="small" tone={staff ? undefined : "pink"} />}
      title={<>{staff ? "พี่" : "น้อง"}{item.nickname || item.name} {staff && <Badge tone="muted">พี่</Badge>}</>}
      sub={<>{where}<TagBadges tags={item.tags} /></>}
      to={to}
    />
  );
}
