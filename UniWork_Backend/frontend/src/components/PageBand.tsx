import type { ReactNode } from "react";

type PageBandProps = {
  title: string;
  sub?: ReactNode;
  /** Buttons on the right of the title (wrap under it on phones). */
  actions?: ReactNode;
  /** Extra rows inside the band, e.g. tabs or a back link above the title. */
  before?: ReactNode;
  children?: ReactNode;
};

/** The squared-paper title band at the top of every signed-in page. */
export default function PageBand({ title, sub, actions, before, children }: PageBandProps) {
  return (
    <section className="page-band grid-paper">
      <div className="page-width">
        {before}
        <div className="page-band-inner">
          <div>
            <h1>{title}</h1>
            {sub && <p className="page-band-sub">{sub}</p>}
          </div>
          {actions && <div className="page-band-actions">{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
