import { DEPARTMENT_LABEL, type Department, type MainActivity } from "../../api/types";

function Stage({ team, value }: { team?: string; value?: string }) {
  if (!value) return null;
  return <span className="ap-stage" data-stage={value}>{team && team + " · "}{value}</span>;
}

export function DepartmentPlans({ activity, departments, compact = false }: {
  activity: MainActivity;
  departments?: Department[];
  compact?: boolean;
}) {
  if (!departments?.length || !activity.departmentPlans) return null;
  return <>{departments.map(code => {
    const plan = activity.departmentPlans?.[code];
    if (!plan) return null;
    if (compact && code === "WELFARE") {
      const stages = [...new Set([plan.welfare, plan.supply].filter(Boolean))];
      return stages.map(value => <Stage key={value} value={value} />);
    }
    const text = plan.main ? activity.staffNotes : plan.detail;
    return <span className="ap-plan" key={code}>
      <strong>
        {plan.color && <i aria-hidden="true" style={{ backgroundColor: "#" + plan.color }} />}
        {DEPARTMENT_LABEL[code]}{plan.main && " · AP กลาง"}
      </strong>
      <Stage team="สวัสดิการ" value={plan.welfare} />
      <Stage team="พัสดุ" value={plan.supply} />
      {text && (compact || !plan.main) && <span className={compact ? "ap-short" : undefined}>{text}</span>}
      {plan.note && <span className={compact ? "ap-short" : undefined}>หมายเหตุ · {plan.note}</span>}
    </span>;
  })}</>;
}
