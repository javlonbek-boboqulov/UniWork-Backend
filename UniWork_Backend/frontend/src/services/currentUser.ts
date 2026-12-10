import { createContext, useContext } from "react";

export type CurrentUser = {
  id: number;
  full_name: string;
  email: string;
  role: string;
  bio?: string | null;
  skills?: string | null;
  is_verified?: boolean;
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
