import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import DashboardLayout from "./DashboardLayout";
import { Button, EmptyState, Loader } from "./ui";
import {
  ApiError,
  api,
  errorMessage,
  getToken,
  setStoredUser,
} from "../services/api";
import { type CurrentUser, CurrentUserContext, useCurrentUser } from "../services/currentUser";
import { companyGatePath } from "../services/companyVerification";
import { forcedPasswordPath } from "../services/passwordReset";
import { type Role, homePathFor } from "../services/roles";

/**
 * Signed-in area. Loads the user from GET /users/me before rendering, so the
 * role used by RequireRole comes from the server, not from localStorage.
 */
export function ProtectedLayout() {
  const token = getToken();
  const { pathname } = useLocation();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    api
      .get<CurrentUser>("/users/me")
      .then((data) => {
        if (cancelled) return;
        setUser(data);
        setStoredUser(data);
      })
      .catch((err) => {
        // A 401 is handled by the API client (session cleared, redirect).
        if (cancelled || (err instanceof ApiError && err.status === 401)) return;
        setError(errorMessage(err, "Profil ma'lumotlarini yuklab bo'lmadi."));
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (error) {
    return (
      <div className="page-width page-body">
        <EmptyState
          tone="error"
          title="Kabinet ochilmadi"
          action={<Button onClick={() => window.location.reload()}>Qayta urinish</Button>}
        >
          {error}
        </EmptyState>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-width page-body">
        <Loader />
      </div>
    );
  }

  // A temporary password from an admin must be replaced before anything
  // else (the API also refuses every other route until then).
  // Then an unapproved company stays on its verification form.
  const forced = forcedPasswordPath(user.must_change_password, pathname) ?? companyGatePath(user, pathname);
  if (forced) {
    return <Navigate to={forced} replace />;
  }

  return (
    <CurrentUserContext.Provider value={{ user, setUser }}>
      <DashboardLayout />
    </CurrentUserContext.Provider>
  );
}

/** Renders the nested routes only for the given roles; others go home. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useCurrentUser();

  if (!roles.includes(user.role as Role)) {
    return <Navigate to={homePathFor(user.role)} replace />;
  }

  return <Outlet />;
}
