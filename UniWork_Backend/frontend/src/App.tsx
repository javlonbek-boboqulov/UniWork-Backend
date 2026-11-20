
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import CompanyDashboard from "./pages/CompanyDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import CreateTask from "./pages/CreateTask";
import EditTask from "./pages/EditTask";
import Tasks from "./pages/Tasks";
import TaskDetails from "./pages/TaskDetails";
import Applications from "./pages/Applications";
import Earnings from "./pages/Earnings";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";

import DashboardLayout from "./components/DashboardLayout";

import "./App.css";
import "./index.css";

function ProtectedLayout() {
  const token = localStorage.getItem("uniwork_token");

  return token ? <DashboardLayout /> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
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
