type Props = { label: string; value: string; onChange: (v: string) => void; disabled?: boolean };
export function ScoreInput({ label, value, onChange, disabled }: Props) {
  const negative = value.startsWith("-");
  const digits = value.replace(/^-/, "");
  return <div role="group" aria-label={label} className="score-input">
    <button type="button" disabled={disabled} aria-label={negative ? "เปลี่ยนเป็นเพิ่มคะแนน" : "เปลี่ยนเป็นหักคะแนน"}
      aria-pressed={negative} onClick={() => onChange(negative ? digits : "-" + digits)}>{negative ? "−" : "+"}</button>
    <input inputMode="numeric" aria-label={label} disabled={disabled} value={digits} placeholder="0"
      onChange={e => {
        const raw = e.target.value;
        if (/^[+-]?\d*$/.test(raw)) onChange(raw.startsWith("+") ? raw.slice(1) : raw.startsWith("-") || !negative || !raw ? raw : "-" + raw);
      }} />
  </div>;
}
