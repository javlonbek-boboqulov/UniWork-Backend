
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Zap,
  LayoutDashboard,
  BriefcaseBusiness,
  FileText,
  Wallet,
  UserRound,
  Settings,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  Building2,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  ApiError,
  api,
  clearSession,
  getStoredUser,
  getToken,
  setStoredUser,
} from "../services/api";

interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  role: string;
}

const studentMenuItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/tasks", label: "Topshiriqlar", icon: BriefcaseBusiness },
  { to: "/applications", label: "Mening arizalarim", icon: FileText },
  { to: "/earnings", label: "Daromad", icon: Wallet },
  { to: "/profile", label: "Profil", icon: UserRound },
  { to: "/settings", label: "Sozlamalar", icon: Settings },
];

const companyMenuItems = [
  {
    to: "/company/dashboard",
    label: "Boshqaruv paneli",
    icon: LayoutDashboard,
    end: true,
  },
  { to: "/profile", label: "Kompaniya profili", icon: Building2 },
  { to: "/settings", label: "Sozlamalar", icon: Settings },
];

const adminMenuItems = [
  {
    to: "/admin/dashboard",
    label: "Boshqaruv paneli",
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: "/profile",
    label: "Admin profili",
    icon: UserRound,
  },
  {
    to: "/settings",
    label: "Sozlamalar",
    icon: Settings,
  },
];

export default function DashboardLayout() {
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!getToken()) {
      navigate("/login", { replace: true });
      return;
    }

    const savedUser = getStoredUser<UserProfile>();
    if (savedUser) {
      setUser(savedUser);
    }

    // A 401 here is handled by the API client (session cleared, redirect).
    api
      .get<UserProfile>("/users/me")
      .then((data) => {
        setUser(data);
        setStoredUser(data);
      })
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 401)) {
          console.error("User profile loading error:", error);
        }
      });
  }, [navigate]);

  const isCompany = user?.role === "company";
  const isAdmin = user?.role === "admin";

  const menuItems = isAdmin
    ? adminMenuItems
    : isCompany
      ? companyMenuItems
      : studentMenuItems;

  const name = user?.full_name || user?.email || "Foydalanuvchi";

  const role = isAdmin
    ? "Administrator"
    : isCompany
      ? "Kompaniya"
      : "Talaba";

  const menuTitle = isAdmin
    ? "ADMIN MENYUSI"
    : isCompany
      ? "KOMPANIYA MENYUSI"
      : "ASOSIY MENYU";

  function logout() {
    clearSession();
    navigate("/login", { replace: true });
  }

  return (
    <main className="workspace">
      {mobileOpen && (
        <button
          className="workspace-overlay"
          aria-label="Menyuni yopish"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`workspace-sidebar ${mobileOpen ? "mobile-open" : ""}`}
      >
        <div className="workspace-brand-row">
          <NavLink to="/" className="workspace-brand">
            <span>
              <Zap size={22} fill="currentColor" />
            </span>
            UniWork
          </NavLink>

          <button
            className="workspace-close"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <p className="workspace-label">{menuTitle}</p>

        <nav className="workspace-nav">
          {menuItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `workspace-nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="workspace-sidebar-bottom">
          <div className="workspace-security">
            <span>
              {isAdmin ? <ShieldCheck size={17} /> : "✓"}
            </span>
            <div>
              <strong>{isAdmin ? "Admin nazorati" : "Xavfsiz profil"}</strong>
              <small>
                {isAdmin
                  ? "Platforma boshqaruvi"
                  : "Akkauntingiz himoyalangan"}
              </small>
            </div>
          </div>

          <button className="workspace-logout" onClick={logout}>
            <LogOut size={18} />
            Chiqish
          </button>
        </div>
      </aside>

      <section className="workspace-main">
        <header className="workspace-topbar">
          <button
            className="workspace-menu-button"
            aria-label="Menyuni ochish"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={20} />
          </button>

          <div className="workspace-search">
            <Search size={17} />
            <input
              placeholder={
                isAdmin
                  ? "Kompaniya qidiring..."
                  : isCompany
                    ? "Topshiriq yoki talaba qidiring..."
                    : "Topshiriq yoki ko‘nikma qidiring..."
              }
            />
            <kbd>⌘ K</kbd>
          </div>

          <button
            className="workspace-notification"
            aria-label="Bildirishnomalar"
          >
            <Bell size={19} />
            <i />
          </button>

          <div className="workspace-user">
            <span className="workspace-avatar">
              {name.charAt(0).toUpperCase()}
            </span>

            <div>
              <strong>{name}</strong>
              <small>{role}</small>
            </div>
          </div>
        </header>

        <div className="workspace-page" key={window.location.pathname}>
          <Outlet />
        </div>
      </section>
    </main>
  );
}
