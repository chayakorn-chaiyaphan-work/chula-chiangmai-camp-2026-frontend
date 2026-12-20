import { useMemo } from "react";
import qrcode from "qrcode-generator";
import { Card } from "./ui";
export function CheckinCard({ code }: { code: string }) {
  return (
    <Card pad as="div">
      <div className="code-card">
        <QrCode value={code} label={"QR รหัส " + code} />
        <div>
          <small>รหัสประจำตัว</small>
          <strong>{code}</strong>
          <small>แสดงรหัสหรือ QR ให้ผู้ดูแลเช็กชื่อ</small>
        </div>
      </div>
    </Card>
  );
}

export function QrCode({ value, label }: { value: string; label: string }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, [value]);
  // svg is generated locally from our own string by the QR library (no user markup)
  return <div className="qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}
