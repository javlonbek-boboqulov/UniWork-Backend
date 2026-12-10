import type { ReactNode } from "react";

/**
 * Pages not redesigned yet (dashboard, applications, profile, settings,
 * company pages, admin) keep their old dark interior inside the new light
 * layout until their own PR. This frame gives them the dark background and
 * light text they were written for, so nothing turns unreadable.
 */
export default function LegacyPage({ children }: { children: ReactNode }) {
  return (
    <div className="legacy-frame page-width">
      <div className="legacy-page">{children}</div>
    </div>
  );
}
