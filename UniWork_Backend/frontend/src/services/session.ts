import { api, apiRequest, setSession } from "./api";

type TokenResponse = { access_token: string; token_type: string };
export type SignedInUser = { id: number; role: string };

/**
 * Logs in and stores the session; used by the login page and right after
 * registration. The password only goes into the login request body: it is
 * never stored, logged or passed on.
 */
export async function signIn(email: string, password: string): Promise<SignedInUser> {
  const form = new URLSearchParams();
  form.set("username", email.trim().toLowerCase());
  form.set("password", password);

  // No stored token is sent here, so a 401 is a wrong password and does
  // not trigger the client's logout redirect.
  const data = await apiRequest<TokenResponse>("/auth/login", { method: "POST", form, token: null });
  const profile = await api.get<SignedInUser>("/users/me", { token: data.access_token });
  setSession(data.access_token, profile);
  return profile;
}
