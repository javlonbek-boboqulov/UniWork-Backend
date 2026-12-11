import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";

import AuthShell from "../components/AuthShell";
import RoleSwitch, { type AccountRole } from "../components/RoleSwitch";
import { Button, Input } from "../components/ui";
import {
  ApiError,
  api,
  apiRequest,
  errorMessageWithRetry,
  setSession,
} from "../services/api";
import { safeNextPath } from "../services/redirect";
import { homePathFor } from "../services/roles";

type TokenResponse = { access_token: string; token_type: string };
type UserProfile = { id: number; role: string };

function loginErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) {
      return "Email yoki parol noto'g'ri. Qaytadan tekshiring.";
    }
  }
  return errorMessageWithRetry(err, "Kirishda xatolik yuz berdi.");
}

export default function Login() {
  const location = useLocation();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const registeredEmail = (location.state as { email?: string } | null)?.email ?? "";

  const [role, setRole] = useState<AccountRole>(params.get("role") === "company" ? "company" : "student");
  const [email, setEmail] = useState(registeredEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const form = new URLSearchParams();
      form.set("username", email.trim().toLowerCase());
      form.set("password", password);

      // No stored token is sent here, so a 401 is a wrong password and
      // does not trigger the client's logout redirect.
      const data = await apiRequest<TokenResponse>("/auth/login", {
        method: "POST",
        form,
        token: null,
      });

      const profile = await api.get<UserProfile>("/users/me", {
        token: data.access_token,
      });

      if (profile.role !== role && profile.role !== "admin") {
        setError("Tanlangan hisob turi mos kelmadi. To'g'ri turini tanlang.");
        return;
      }

      setSession(data.access_token, profile);
      // Back to where the visitor started (e.g. a landing search); the
      // route guards still send other roles to their own home page.
      navigate(next ?? homePathFor(profile.role), { replace: true });
    } catch (err) {
      setError(loginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const registerLink = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <AuthShell
      title="Tizimga kirish"
      subtitle="Hisobingizga kiring va topshiriqlarni davom ettiring."
      footer={<>Hisobingiz yo'qmi? <Link to={registerLink}>Ro'yxatdan o'ting</Link></>}
    >
      {registeredEmail && (
        <p className="notice notice-success" role="status">
          Hisob yaratildi. Endi parolingiz bilan kiring.
        </p>
      )}

      <RoleSwitch value={role} onChange={setRole} />

      <form onSubmit={handleSubmit} className="auth-form">
        <Input
          id="login-email"
          label="Email manzili"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
          required
        />

        <Input
          id="login-password"
          label="Parol"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Parolingiz"
          required
          trailing={
            <Button
              variant="ghost"
              iconOnly
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"}
              aria-pressed={showPassword}
              aria-controls="login-password"
            >
              {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
            </Button>
          }
        />

        {error && <p className="notice notice-error" role="alert">{error}</p>}

        <Button type="submit" variant="primary" block disabled={loading}>
          {loading ? "Kirilmoqda..." : "Kirish"}
        </Button>
      </form>
    </AuthShell>
  );
}
