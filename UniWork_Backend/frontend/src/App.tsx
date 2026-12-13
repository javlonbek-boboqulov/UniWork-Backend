
import { lazy, Suspense, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";

// Each page is its own chunk, loaded when its route is first opened.
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const CompanyDashboard = lazy(() => import("./pages/CompanyDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const CreateTask = lazy(() => import("./pages/CreateTask"));
const EditTask = lazy(() => import("./pages/EditTask"));
const TaskApplications = lazy(() => import("./pages/TaskApplications"));
const Tasks = lazy(() => import("./pages/Tasks"));
const TaskDetails = lazy(() => import("./pages/TaskDetails"));
const Applications = lazy(() => import("./pages/Applications"));
const Earnings = lazy(() => import("./pages/Earnings"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const CompanyVerification = lazy(() => import("./pages/CompanyVerification"));

import LiveAnnouncer from "./components/LiveAnnouncer";
import PageLoader from "./components/PageLoader";
import { ProtectedLayout, RequireRole } from "./components/RouteGuards";
import { setUnauthorizedHandler } from "./services/api";
import { routeTitle } from "./services/pageTitle";
import { focusPageHeading } from "./services/routeFocus";

import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/motion.css";
import "./styles/ui.css";
import "./styles/layout.css";
import "./styles/landing.css";
import "./styles/auth.css";
import "./styles/tasks.css";
import "./styles/cabinet.css";

// After a 401 the API client has already cleared the session; send the
// user to /login through the router instead of reloading the page.
function UnauthorizedRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    setUnauthorizedHandler(() => navigate("/login", { replace: true }));
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  return null;
}

// Every route gets its own tab title ("Sahifa nomi — UniWork"). A page
// that learns a more specific name later (a task) overrides it itself.
function RouteTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = routeTitle(pathname);
  }, [pathname]);

  return null;
}

// When the pathname changes (not on the first load, not on ?query or
// #hash changes), focus goes to the new page's heading.
function RouteFocus() {
  const { pathname } = useLocation();
  // The pathname the app opened on; null once the user has navigated, so a
  // later return to that same page moves focus too. (StrictMode runs the
  // effect twice only on mount, where this returns early both times.)
  const firstLoad = useRef<string | null>(pathname);

  useEffect(() => {
    if (firstLoad.current === pathname) return;
    firstLoad.current = null;
    return focusPageHeading();
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <UnauthorizedRedirect />
      <RouteTitle />
      <RouteFocus />
      <LiveAnnouncer />
      {/* Public pages wait here; signed-in pages wait inside the layout
          (components/DashboardLayout), so the header stays on screen. */}
      <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Ommaviy sahifalar */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Himoyalangan sahifalar: rol GET /users/me dan olinadi */}
        <Route element={<ProtectedLayout />}>
          {/* Student sahifalari */}
          <Route element={<RequireRole roles={["student"]} />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/applications" element={<Applications />} />
            <Route path="/earnings" element={<Earnings />} />
          </Route>

          {/* Topshiriq tafsilotlari: hamma rollar ko'ra oladi, ariza
              formasi faqat talabaga chiqadi */}
          <Route path="/tasks/:taskId" element={<TaskDetails />} />

          {/* Company sahifalari */}
          <Route element={<RequireRole roles={["company"]} />}>
            <Route path="/company/dashboard" element={<CompanyDashboard />} />
            <Route path="/company/verification" element={<CompanyVerification />} />
            <Route path="/company/tasks/new" element={<CreateTask />} />
            <Route
              path="/company/tasks/:taskId/edit"
              element={<EditTask />}
            />
            <Route
              path="/company/tasks/:taskId/applications"
              element={<TaskApplications />}
            />
          </Route>

          {/* Admin sahifasi */}
          <Route element={<RequireRole roles={["admin"]} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
          </Route>

          {/* Umumiy sahifalar */}
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Noma'lum manzillar */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
