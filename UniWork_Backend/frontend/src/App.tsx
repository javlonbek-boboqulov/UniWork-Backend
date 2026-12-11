
import { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import CompanyDashboard from "./pages/CompanyDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import CreateTask from "./pages/CreateTask";
import EditTask from "./pages/EditTask";
import TaskApplications from "./pages/TaskApplications";
import Tasks from "./pages/Tasks";
import TaskDetails from "./pages/TaskDetails";
import Applications from "./pages/Applications";
import Earnings from "./pages/Earnings";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";

import LegacyPage from "./components/LegacyPage";
import { ProtectedLayout, RequireRole } from "./components/RouteGuards";
import { setUnauthorizedHandler } from "./services/api";

import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/motion.css";
import "./styles/ui.css";
import "./styles/layout.css";
import "./styles/landing.css";
import "./styles/auth.css";
import "./styles/tasks.css";
import "./App.css";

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

export default function App() {
  return (
    <BrowserRouter>
      <UnauthorizedRedirect />
      <Routes>
        {/* Ommaviy sahifalar */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Himoyalangan sahifalar: rol GET /users/me dan olinadi */}
        <Route element={<ProtectedLayout />}>
          {/* Student sahifalari */}
          <Route element={<RequireRole roles={["student"]} />}>
            <Route path="/dashboard" element={<LegacyPage><Dashboard /></LegacyPage>} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/applications" element={<LegacyPage><Applications /></LegacyPage>} />
            <Route path="/earnings" element={<LegacyPage><Earnings /></LegacyPage>} />
          </Route>

          {/* Topshiriq tafsilotlari: hamma rollar ko'ra oladi, ariza
              formasi faqat talabaga chiqadi */}
          <Route path="/tasks/:taskId" element={<TaskDetails />} />

          {/* Company sahifalari */}
          <Route element={<RequireRole roles={["company"]} />}>
            <Route path="/company/dashboard" element={<LegacyPage><CompanyDashboard /></LegacyPage>} />
            <Route path="/company/tasks/new" element={<LegacyPage><CreateTask /></LegacyPage>} />
            <Route
              path="/company/tasks/:taskId/edit"
              element={<LegacyPage><EditTask /></LegacyPage>}
            />
            <Route
              path="/company/tasks/:taskId/applications"
              element={<LegacyPage><TaskApplications /></LegacyPage>}
            />
          </Route>

          {/* Admin sahifasi */}
          <Route element={<RequireRole roles={["admin"]} />}>
            <Route path="/admin/dashboard" element={<LegacyPage><AdminDashboard /></LegacyPage>} />
          </Route>

          {/* Umumiy sahifalar */}
          <Route path="/profile" element={<LegacyPage><Profile /></LegacyPage>} />
          <Route path="/settings" element={<LegacyPage><Settings /></LegacyPage>} />
        </Route>

        {/* Noma'lum manzillar */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
