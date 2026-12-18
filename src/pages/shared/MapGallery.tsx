import { ZoomIn } from "lucide-react";
import type { ReactNode } from "react";
import type { CampImage } from "../../api/types";
import { Badge, Card } from "../../components/ui";

export function MapGallery({ images, actions }: {
  images: CampImage[];
  actions?: (image: CampImage) => ReactNode;
}) {
  return <div className="plan-grid">{images.map(item => (
    <Card pad key={item.id}>
      <a className="camp-map" href={item.imageUrl} target="_blank" rel="noreferrer">
        <img loading="lazy" src={item.imageUrl} alt={item.title} />
        <strong>{item.title}</strong>
        {item.location && <span>{item.location}</span>}
        <span><ZoomIn size={18} /> เปิดภาพขนาดเต็ม</span>
      </a>
      {item.description && <p style={{ whiteSpace: "pre-wrap" }}>{item.description}</p>}
      {item.staffOnly && <Badge tone="muted">เฉพาะทีมงาน</Badge>}
      {actions?.(item)}
    </Card>
  ))}</div>;
}
