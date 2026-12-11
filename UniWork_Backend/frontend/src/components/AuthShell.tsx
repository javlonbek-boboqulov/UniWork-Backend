import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import Logo from "./Logo";

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
};

/** Squared paper with one white sheet in the middle (login, register). */
export default function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="auth grid-paper">
      <header className="auth-top">
        <Logo />
      </header>
      <main className="auth-main">
        <section className="sheet auth-sheet" aria-labelledby="auth-title">
          <h1 id="auth-title">{title}</h1>
          <p className="auth-sub">{subtitle}</p>
          {children}
          <div className="auth-footer">{footer}</div>
        </section>
        <Link to="/" className="auth-home">Bosh sahifaga qaytish</Link>
      </main>
    </div>
  );
}
