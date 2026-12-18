import { Phone } from "lucide-react";
import { inPreview } from "../api/preview";

type Props = { phone: string; ariaLabel?: string } & (
  | { variant: "emergency"; label: string }
  | { variant: "pill" | "number"; label?: never }
);

export function PhoneLink({ phone, variant, label: emergencyLabel, ariaLabel }: Props) {
  const demo = inPreview();
  const number = phone.replace(/[^\d+]/g, "");
  const emergency = variant === "emergency";
  const label = emergency ? emergencyLabel : variant === "pill" ? "โทร" : phone;
  const className = emergency ? "button button--danger" : variant === "pill" ? "pill" : "accent-text";
  const content = <>
    <Phone size={emergency ? 18 : variant === "pill" ? 16 : 14} aria-hidden="true" />
    <span>{label}{demo && emergency ? " (จำลอง)" : ""}</span>
  </>;
  const props = { className, style: { display: "inline-flex", alignItems: "center", gap: 4 } };
  return demo || !/^\+?\d+$/.test(number)
    ? <span {...props} aria-disabled="true">{content}</span>
    : <a {...props} aria-label={ariaLabel} href={`tel:${number}`}>{content}</a>;
}
