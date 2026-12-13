import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BriefcaseBusiness, FileText, House, LogOut, Plus, Settings, UserRound } from "lucide-react";

import { clearSession } from "../services/api";
import { companyPostingBlock } from "../services/companyStatus";
import { useCurrentUser } from "../services/currentUser";
import { roleLabel } from "../services/labels";
import { homePathFor } from "../services/roles";
import Logo from "./Logo";
import { buttonClassName } from "./ui/buttonClassName";

type NavItem = { to: string; label: string; end?: boolean };

const NAV: Record<string, NavItem[]> = {
  student: [
    { to: "/dashboard", label: "Bosh sahifa", end: true },
    { to: "/tasks", label: "Topshiriqlar" },
    { to: "/applications", label: "Arizalarim" },
    { to: "/earnings", label: "Daromad" },
  ],
  company: [
    { to: "/company/dashboard", label: "Topshiriqlarim", end: true },
    { to: "/profile", label: "Kompaniya profili" },
  ],
  admin: [
    { to: "/admin/dashboard", label: "Boshqaruv paneli", end: true },
    { to: "/profile", label: "Profil" },
  ],
};

/** Phone tab bar for students (< 640px). */
const STUDENT_TABS = [
  { to: "/dashboard", label: "Bosh sahifa", icon: House },
  { to: "/tasks", label: "Topshiriqlar", icon: BriefcaseBusiness },
  { to: "/applications", label: "Arizalarim", icon: FileText },
  { to: "/profile", label: "Profil", icon: UserRound },
];

function navClass({ isActive }: { isActive: boolean }) {
  return `app-nav-link${isActive ? " active" : ""}`;
}

export default function DashboardLayout() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();

  const role = user.role in NAV ? user.role : "student";
  const isStudent = role === "student";
  const postingBlock = companyPostingBlock(user);
  const name = user.full_name || user.email || "Foydalanuvchi";

  function logout() {
    clearSession();
    navigate("/login", { replace: true });
  }

  return (
    <div className={`app-shell${isStudent ? " has-tabbar" : ""}`}>
      <a className="skip-link" href="#main">Asosiy qismga o'tish</a>

      <header className="app-header grid-paper">
        <div className="app-header-inner page-width">
          <Logo to={homePathFor(role)} />

          <nav className={`app-nav${isStudent ? " app-nav-student" : ""}`} aria-label="Asosiy menyu">
            {NAV[role].map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
            {role === "company" && postingBlock && (
              <button
                type="button"
                className={buttonClassName({ variant: "accent", size: "sm" }, "app-nav-cta")}
                disabled
                title={postingBlock.message}
              >
                <Plus size={18} aria-hidden="true" />
                Yangi topshiriq
              </button>
            )}
            {role === "company" && !postingBlock && (
              <NavLink
                to="/company/tasks/new"
                className={buttonClassName({ variant: "accent", size: "sm" }, "app-nav-cta")}
              >
                <Plus size={18} aria-hidden="true" />
                Yangi topshiriq
              </NavLink>
            )}
          </nav>

          <div className="app-account">
            <NavLink
              to="/settings"
              className={buttonClassName({ variant: "ghost", iconOnly: true }, "app-account-extra")}
              aria-label="Sozlamalar"
              title="Sozlamalar"
            >
              <Settings size={20} aria-hidden="true" />
            </NavLink>
            <NavLink to="/profile" className="app-avatar-link" aria-label={`Profil: ${name}`}>
              <span className="app-avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
              <span className="app-account-text">
                <strong>{name}</strong>
                <small>{roleLabel(user.role)}</small>
              </span>
            </NavLink>
            <button
              type="button"
              className={buttonClassName({ variant: "ghost", iconOnly: true }, "app-account-extra")}
              onClick={logout}
              aria-label="Chiqish"
              title="Chiqish"
            >
              <LogOut size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="app-main">
        <Outlet />
      </main>

      {/* On phones the header keeps only logo and avatar: settings and
          logout move here, below the content. */}
      <footer className="app-footer page-width">
        {isStudent && <NavLink to="/earnings" className="app-footer-link">Daromad</NavLink>}
        <NavLink to="/settings" className="app-footer-link">Sozlamalar</NavLink>
        <button type="button" className="app-footer-link" onClick={logout}>Chiqish</button>
      </footer>

      {isStudent && (
        <nav className="app-tabbar" aria-label="Pastki menyu">
          {STUDENT_TABS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `app-tab${isActive ? " active" : ""}`}>
              <Icon size={22} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
