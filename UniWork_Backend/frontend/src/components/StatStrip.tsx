import type { ReactNode } from "react";

export type StatItem = {
  label: string;
  value: ReactNode;
  /** Text colour of the number: one of the state tones. */
  tone?: "default" | "amber" | "green" | "red" | "muted";
};

/** One sheet with numbers side by side, split by dashed rules. */
export default function StatStrip({ items, label, raised = false }: { items: StatItem[]; label: string; raised?: boolean }) {
  return (
    <dl className={`stat-strip${raised ? " stat-strip-raised" : ""}`} aria-label={label}>
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd className={item.tone && item.tone !== "default" ? `stat-${item.tone}` : undefined}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
