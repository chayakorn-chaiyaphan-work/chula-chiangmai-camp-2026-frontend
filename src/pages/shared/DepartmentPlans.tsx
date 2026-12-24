import type { Department, MainActivity } from "../../api/types";
import { departmentWork } from "./schedule";

export function DepartmentPlans({ activity, departments, compact = false }: {
  activity: MainActivity;
  departments?: Department[];
  compact?: boolean;
}) {
  if (!departments?.length) return null;
  const tasks = new Set(departments.flatMap(code => departmentWork(activity, code)));
  tasks.delete(activity.name?.trim() ?? "");
  if (!compact) tasks.delete(activity.staffNotes?.trim() ?? "");
  if (!tasks.size) return null;
  return <span className="ap-plan">
    {[...tasks].map(task => <span key={task}>{task}</span>)}
  </span>;
}
