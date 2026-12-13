import { createContext, useContext } from "react";

export type CurrentUser = {
  id: number;
  full_name: string;
  email: string;
  role: string;
  bio?: string | null;
  skills?: string | null;
  university?: string | null;
  /** 1-4: bachelor's year, 5-6: master's. */
  study_year?: number | null;
  is_verified?: boolean;
  /** Companies only: "pending", "approved" or "rejected". */
  company_status?: string | null;
  /** An admin issued a temporary password: the user must replace it first. */
  must_change_password?: boolean;
  created_at?: string;
};

type CurrentUserContextValue = {
  user: CurrentUser;
  setUser: (user: CurrentUser) => void;
};

// Provided by ProtectedLayout once GET /users/me has answered, so every
// page inside it can rely on a real user with the server's role.
export const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

export function useCurrentUser(): CurrentUserContextValue {
  const value = useContext(CurrentUserContext);
  if (!value) {
    throw new Error("useCurrentUser must be used inside ProtectedLayout.");
  }
  return value;
}
