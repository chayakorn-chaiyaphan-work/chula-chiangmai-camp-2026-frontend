import clsx from "clsx";
import { AlertCircle, ChevronDown, ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import qrcode from "qrcode-generator";
import { useEffect, useId, useMemo } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { errorMessage } from "../api/errors";
import { initials } from "../lib/format";

/* ---------- brand & avatars ---------- */

export function BrandMark() {
  return (
    <div className="brand" aria-label="Chula Chiang Mai Camp 26">
      <span className="brand__script">Chula Chiang Mai</span>
      <span className="brand__name">ค่ายแนะแนวการศึกษาจุฬาฯ-เชียงใหม่</span>
      <span className="brand__sub">ครั้งที่ 26</span>
    </div>
  );
}

export function Avatar({ src, name, size = "medium", tone }: { src?: string | null; name?: string; size?: "small" | "medium" | "large"; tone?: "pink" }) {
  const cls = clsx("avatar", size !== "medium" && `avatar--${size}`, tone && `avatar--${tone}`);
  if (src) return <img className={cls} src={src} alt="" referrerPolicy="no-referrer" />;
  return <span className={cls} aria-hidden="true">{initials(name || "")}</span>;
}

/* ---------- buttons ---------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  small?: boolean;
  icon?: ReactNode;
  loading?: boolean;
};

export function Button({ className, variant = "primary", small, icon, loading, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={clsx("button", `button--${variant}`, small && "button--small", className)} disabled={disabled || loading} {...props}>
      {loading ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}

export function Pill({ children, danger, className, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  return <button type={type} className={clsx("pill", danger && "pill--danger", className)} {...props}>{children}</button>;
}

export function Badge({ children, tone }: { children: ReactNode; tone?: "dark" | "pink" | "gold" | "danger" | "muted" }) {
  return <span className={clsx("badge", tone && `badge--${tone}`)}>{children}</span>;
}

/* ---------- layout pieces ---------- */

export function Card({ children, pad, tone, className, as: As = "section" }: { children: ReactNode; pad?: boolean; tone?: "dark" | "subtle" | "accent"; className?: string; as?: "section" | "div" | "article" }) {
  return <As className={clsx("card", pad && "card--pad", tone && `card--${tone}`, className)}>{children}</As>;
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="group-label">{children}</p>;
}

interface RowProps {
  title: ReactNode;
  sub?: ReactNode;
  lead?: ReactNode;
  trail?: ReactNode;
  to?: string;
  onClick?: () => void;
  chevron?: boolean;
  muted?: boolean;
}

export function Row({ title, sub, lead, trail, to, onClick, chevron, muted }: RowProps) {
  const inner = (
    <>
      {lead && <span className="row__lead">{lead}</span>}
      <span className="row__body">
        <span className="row__title">{title}</span>
        {sub && <span className="row__sub">{sub}</span>}
      </span>
      {trail}
      {(chevron ?? Boolean(to)) && <ChevronRight size={18} className="row__chev" aria-hidden="true" />}
    </>
  );
  const cls = clsx("row", muted && "row--muted");
  if (to) return <NavLink end className={({ isActive }) => clsx(cls, isActive && "row--active")} to={to}>{inner}</NavLink>;
  if (onClick) return <button type="button" className={cls} onClick={onClick}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function FieldPair({ children }: { children: ReactNode }) {
  return <div className="field-pair">{children}</div>;
}

export function StatsGrid({ children }: { children: ReactNode }) {
  return <div className="stats">{children}</div>;
}

export function ProfileHeader({ children }: { children: ReactNode }) {
  return <div className="hello">{children}</div>;
}

export function List({ children }: { children: ReactNode }) {
  return <div className="card list">{children}</div>;
}

export function IconTile({ children, tone }: { children: ReactNode; tone?: "pink" | "danger" }) {
  return <span className={clsx("icon-tile", tone && `icon-tile--${tone}`)} aria-hidden="true">{children}</span>;
}

export function Stat({ value, label, tone, onClick, active }: { value: ReactNode; label: string; tone?: "dark" | "pink" | "subtle" | "gold"; onClick?: () => void; active?: boolean }) {
  const cls = clsx("stat", tone && `stat--${tone}`, active && "is-active");
  const body = (<><strong>{value}</strong><span>{label}</span></>);
  if (onClick) return <button type="button" className={cls} onClick={onClick} aria-pressed={active}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

export function Note({ children, icon, tone }: { children: ReactNode; icon?: ReactNode; tone?: "pink" | "danger" }) {
  return <div className={clsx("note", tone && `note--${tone}`)}>{icon}<span>{children}</span></div>;
}

export function KeyValues({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="card" style={{ margin: 0 }}>
      {items.filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => (
        <div className="kv" key={k}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  );
}

/* ---------- filters & toggles ---------- */

export function Chips({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  return <div className={clsx("chips", wrap && "chips--wrap")} role="group">{children}</div>;
}

export function Chip({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick?: () => void }) {
  return <button type="button" className={clsx("chip", on && "is-on")} aria-pressed={on} onClick={onClick}>{children}</button>;
}

/** A chip that is really a select (e.g. "กลุ่ม: ทั้งหมด ▾"). */
export function ChipSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
  return (
    <label className="chip">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
        {options.map((o) => <option key={o.value} value={o.value}>{`${label}: ${o.label}`}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </label>
  );
}

export function ChipSep() {
  return <span className="chip-sep" aria-hidden="true" />;
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (value: T) => void; options: Array<{ value: T; label: string }>; label: string }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} className={clsx(o.value === value && "is-on")} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="toggle" disabled={disabled} onClick={() => onChange(!checked)} />;
}

/* ---------- form fields ---------- */

export function Field({ label, hint, error, children, htmlFor }: { label?: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <span className="field__hint">{hint}</span>}
      {error && <span className="field__error" role="alert">{error}</span>}
    </div>
  );
}

export function TextInput({ label, hint, error, suffix, className, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; hint?: ReactNode; error?: string; suffix?: string }) {
  const auto = useId();
  const inputId = id || auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId}>
      <div className="input-wrap">
        <input id={inputId} className={clsx("input", className)} aria-invalid={Boolean(error)} {...props} />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
    </Field>
  );
}

export function TextArea({ label, hint, error, id, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: ReactNode; hint?: ReactNode; error?: string }) {
  const auto = useId();
  const inputId = id || auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId}>
      <textarea id={inputId} className="textarea" aria-invalid={Boolean(error)} {...props} />
    </Field>
  );
}

export function SelectInput({ label, hint, options, id, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label?: ReactNode; hint?: ReactNode; options: Array<{ value: string; label: string }> }) {
  const auto = useId();
  const inputId = id || auto;
  return (
    <Field label={label} hint={hint} htmlFor={inputId}>
      <select id={inputId} className="select" {...props}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="input-wrap">
      <Search size={18} aria-hidden="true" />
      <input className="input" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

/* ---------- overlays ---------- */

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="sheet__handle" />
        <div className="section-title">
          <h2>{title}</h2>
          <button type="button" className="topbar__back" onClick={onClose} aria-label="ปิด"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- top bar ---------- */

export function TopBar({ title, back, action }: { title: string; back?: boolean | string; action?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="topbar">
      {back && (
        <button type="button" className="topbar__back" aria-label="ย้อนกลับ" onClick={() => (typeof back === "string" ? navigate(back) : navigate(-1))}>
          <ChevronLeft size={22} />
        </button>
      )}
      <h1>{title}</h1>
      {action}
    </header>
  );
}

/* ---------- states ---------- */

export function LoadingState({ label = "กำลังโหลด…" }: { label?: string }) {
  return (
    <div className="full-state" role="status">
      <BrandMark />
      <LoaderCircle className="spin" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ title = "โหลดหน้านี้ไม่สำเร็จ", message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div className="full-state" role="alert">
      <span className="full-state__error"><AlertCircle size={24} /></span>
      <h1>{title}</h1>
      <p>{message}</p>
      {onRetry && <Button variant="secondary" icon={<RefreshCw size={18} />} onClick={onRetry}>ลองอีกครั้ง</Button>}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="inline-state">
      {icon}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function Alert({ children, ok }: { children: ReactNode; ok?: boolean }) {
  return <div className={clsx("alert", ok && "alert--ok")} role={ok ? "status" : "alert"}>{children}</div>;
}

export function QueryError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="alert" role="alert" style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <span style={{ flex: 1 }}>{errorMessage(error)}</span>
      {onRetry && <Pill onClick={onRetry}>ลองใหม่</Pill>}
    </div>
  );
}

export function Skeletons({ count = 3 }: { count?: number }) {
  return <div role="status" aria-label="กำลังโหลด" style={{ display: "grid", gap: 10 }}>{Array.from({ length: count }, (_, i) => <div className="skeleton" key={i} />)}</div>;
}

/** Renders loading / error / content for a TanStack query result. */
export function Async<T>({ query, children, skeletons = 3 }: { query: { data: T | undefined; isPending: boolean; error: unknown; refetch: () => unknown }; children: (data: T) => ReactNode; skeletons?: number }) {
  if (query.isPending) return <Skeletons count={skeletons} />;
  if (query.error || query.data === undefined) return <QueryError error={query.error} onRetry={() => query.refetch()} />;
  return <>{children(query.data)}</>;
}

/* ---------- QR ---------- */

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
