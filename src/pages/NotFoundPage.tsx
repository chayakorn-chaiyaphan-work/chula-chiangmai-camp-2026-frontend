import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main className="full-state">
      <h1>ไม่พบหน้านี้</h1>
      <p>ลิงก์อาจเก่าหรือพิมพ์ผิด</p>
      <Link className="button button--secondary" to="/" style={{ maxWidth: 280 }}>กลับหน้าหลัก</Link>
    </main>
  );
}
