import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  /** "error" uses the red frame and is announced to screen readers. */
  tone?: "default" | "error";
};

export default function EmptyState({ title, children, icon, action, tone = "default" }: EmptyStateProps) {
  return (
    <div className={`empty-state${tone === "error" ? " empty-state-error" : ""}`} role={tone === "error" ? "alert" : undefined}>
      {icon && <span className="empty-state-icon" aria-hidden="true">{icon}</span>}
      <h3>{title}</h3>
      {children && <div className="empty-state-text">{children}</div>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
