import type { Me } from "../api/types";
import { BedDouble } from "lucide-react";
import { useMe } from "../auth/SessionProvider";
import { Card } from "./ui";

export function MyRoom() {
  const { room, staff } = useMe();
  if (!room && !staff) return null;
  return <RoomCard room={room} title="ห้องพักของฉัน" />;
}

export function RoomCard({ room, title = "ห้องพัก" }: { room: Me["room"]; title?: string }) {
  return (
    <Card pad tone="subtle">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <BedDouble size={24} aria-hidden="true" />
        <div>
          <strong>{room ? title + " · " + room.number : title}</strong>
          <p className="muted">{room ? "หอพัก" + room.dorm + " · ชั้น " + room.floor : "รอแจ้งหมายเลขห้องพัก"}</p>
        </div>
      </div>
    </Card>
  );
}
