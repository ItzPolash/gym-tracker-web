import { useEffect, useState, useRef } from "react";
export const number = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 1 });
export const time = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  return m >= 60
    ? `${Math.floor(m / 60)}h ${m % 60}m`
    : `${m}m ${Math.floor(seconds % 60)}s`;
};
export function Numeric({
  value,
  label,
  integer = false,
  onCommit,
  disabled = false,
  live = false,
}: {
  value: number;
  label: string;
  integer?: boolean;
  disabled?: boolean;
  live?: boolean;
  onCommit: (n: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(String(value));
  }, [value]);
  return (
    <input
      aria-label={label}
      inputMode={integer ? "numeric" : "decimal"}
      type="text"
      value={draft}
      disabled={disabled}
      onFocus={() => {
        focused.current = true;
      }}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const n = text.trim() ? Number(text.replace(",", ".")) : NaN;
        if (
          live &&
          Number.isFinite(n) &&
          n >= 0 &&
          (!integer || (Number.isInteger(n) && n >= 1 && n <= 1000))
        )
          onCommit(n);
      }}
      onBlur={() => {
        focused.current = false;
        const n = draft.trim() ? Number(draft.replace(",", ".")) : NaN;
        if (
          !Number.isFinite(n) ||
          n < 0 ||
          (integer && (!Number.isInteger(n) || n < 1 || n > 1000))
        ) {
          setDraft(String(value));
          return;
        }
        if (n !== value) onCommit(n);
      }}
    />
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">＋</span>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}
