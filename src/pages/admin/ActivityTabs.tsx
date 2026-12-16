import { useNavigate } from "react-router-dom";
import { Segmented } from "../../components/ui";

export function ActivityTabs({ value }: { value: "main" | "special" }) {
  const navigate = useNavigate();
  return (
    <Segmented
      label="ประเภทกิจกรรม"
      value={value}
      onChange={next => {
        if (next !== value) navigate(next === "main" ? "/admin/activities" : "/admin/activities/special");
      }}
      options={[{ value: "main", label: "กิจกรรมหลัก" }, { value: "special", label: "กิจกรรมพิเศษ" }]}
    />
  );
}
