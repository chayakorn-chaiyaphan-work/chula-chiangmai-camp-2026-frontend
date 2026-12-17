import { DEPARTMENT_LABEL, type GroupRef } from "../api/types";
import { ChipSelect } from "./ui";

type FilterProps = { value: string; onChange: (value: string) => void };

const all = { value: "", label: "ทั้งหมด" };
const departments = [all, ...Object.entries(DEPARTMENT_LABEL).map(([value, label]) => ({ value, label }))];

export function DepartmentFilter(props: FilterProps) {
  return <ChipSelect label="ฝ่าย" {...props} options={departments} />;
}

type GroupFilterProps = FilterProps & {
  groups?: ReadonlyArray<{ group?: GroupRef | null }>;
  sortByName?: boolean;
};

export function GroupFilter({ groups = [], sortByName, ...props }: GroupFilterProps) {
  const options = groups.map(({ group }) => ({ value: group?.id ?? "", label: group?.name ?? "" }));
  if (sortByName) options.sort((a, b) => a.label.localeCompare(b.label, "th", { numeric: true }));
  return <ChipSelect label="กลุ่ม" {...props} options={[all, ...options]} />;
}
