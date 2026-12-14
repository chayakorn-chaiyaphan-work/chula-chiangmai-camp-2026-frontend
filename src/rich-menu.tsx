import { House, QrCode, Sparkles, Phone, Trophy, UsersRound } from "lucide-react";
import { createRoot } from "react-dom/client";
import "./styles/rich-menu.css";

// Order must match `paths` in tools/publish-rich-menu.mjs (3 × 2 grid, left→right, top→bottom).
const items = [
  { label: "หน้าหลัก", detail: "ผลคณะ · คะแนนกลุ่ม · ประกาศ", icon: House, tone: "pink" },
  { label: "กิจกรรมพิเศษ", detail: "ส่งหลักฐาน รับคะแนนเข้ากลุ่ม", icon: Sparkles, tone: "green" },
  { label: "อันดับกลุ่ม", detail: "คะแนนรวมทุกกลุ่ม", icon: Trophy, tone: "gold" },
  { label: "กลุ่มของฉัน", detail: "พี่กลุ่มและเพื่อน ๆ", icon: UsersRound, tone: "blue" },
  { label: "ฉัน", detail: "QR เช็คชื่อ · ข้อมูลของฉัน", icon: QrCode, tone: "forest" },
  { label: "ฉุกเฉิน", detail: "โทรหาพี่กลุ่ม · เบอร์ค่าย", icon: Phone, tone: "coral" },
];

export function RichMenu() {
  return (
    <main className="rich-menu">
      {items.map(({ label, detail, icon: Icon, tone }, index) => (
        <section className={`rich-menu__item rich-menu__item--${tone}`} key={label}>
          <span className="rich-menu__number">0{index + 1}</span>
          <span className="rich-menu__icon"><Icon strokeWidth={2.2} /></span>
          <div><h1>{label}</h1><p>{detail}</p></div>
          {index === 0 && <span className="rich-menu__brand">CHULA CHIANG MAI · CAMP 26</span>}
        </section>
      ))}
    </main>
  );
}

createRoot(document.getElementById("rich-menu-root")!).render(<RichMenu />);
