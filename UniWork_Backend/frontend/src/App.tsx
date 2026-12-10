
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

import DashboardLayout from "./components/DashboardLayout";
import { getToken, setUnauthorizedHandler } from "./services/api";

import "./App.css";
import "./index.css";

function ProtectedLayout() {
  return getToken() ? <DashboardLayout /> : <Navigate to="/login" replace />;
}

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

        {/* Himoyalangan sahifalar */}
        <Route element={<ProtectedLayout />}>
          {/* Student sahifalari */}
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/tasks/:taskId" element={<TaskDetails />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/earnings" element={<Earnings />} />

          {/* Company sahifalari */}
          <Route path="/company/dashboard" element={<CompanyDashboard />} />
          <Route path="/company/tasks/new" element={<CreateTask />} />
          <Route
            path="/company/tasks/:taskId/edit"
            element={<EditTask />}
          />
          <Route
            path="/company/tasks/:taskId/applications"
            element={<TaskApplications />}
          />

          {/* Admin sahifasi */}
          <Route path="/admin/dashboard" element={<AdminDashboard />} />

          {/* Umumiy sahifalar */}
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Noma'lum manzillar */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
