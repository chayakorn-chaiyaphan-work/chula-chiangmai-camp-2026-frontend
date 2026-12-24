import { BedDouble } from "lucide-react";
import { useMe } from "../auth/SessionProvider";
import { Card } from "./ui";

export function MyRoom() {
  const { room, staff } = useMe();
  if (!room && !staff) return null;
  return (
    <Card pad tone="subtle">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <BedDouble size={24} aria-hidden="true" />
        <div>
          <strong>{room ? "ห้องพักของฉัน · " + room.number : "ห้องพักของฉัน"}</strong>
          <p className="muted">{room ? "หอพัก" + room.dorm + " · ชั้น " + room.floor : "รอแจ้งหมายเลขห้องพัก"}</p>
        </div>
      </div>
    </Card>
  );
}
