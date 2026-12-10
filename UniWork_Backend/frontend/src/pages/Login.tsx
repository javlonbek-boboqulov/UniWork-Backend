
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Zap,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  Building2,
} from "lucide-react";

import {
  ApiError,
  api,
  apiRequest,
  errorMessage,
  formatRetryAfter,
  setSession,
} from "../services/api";

type TokenResponse = { access_token: string; token_type: string };
type UserProfile = { id: number; role: string };

function loginErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) {
      return "Email yoki parol noto'g'ri. Qaytadan tekshiring.";
    }
    if (err.status === 429) {
      return err.retryAfter
        ? `Juda ko'p muvaffaqiyatsiz urinish. ${formatRetryAfter(err.retryAfter)}dan keyin qayta urinib ko'ring.`
        : err.message;
    }
  }
  return errorMessage(err, "Kirishda xatolik yuz berdi.");
}

export default function Login() {
  const [role, setRole] = useState<"student" | "company">("student");
  const [email, setEmail] = useState("");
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

      if (profile.role === "admin") {
        navigate("/admin/dashboard", { replace: true });
      } else if (profile.role === "company") {
        navigate("/company/dashboard", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(loginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <Link to="/" className="auth-brand">
        <span>
          <Zap size={22} fill="currentColor" />
        </span>
        UniWork
      </Link>

      <section className="auth-card">
        <div className="auth-symbol">
          <Lock size={23} />
        </div>

        <div className="eyebrow auth-eyebrow">
          YANA KO'RISHGANIMIZDAN XURSANDMIZ
        </div>

        <h1>Tizimga kirish</h1>
        <p className="auth-subtitle">
          Hisobingizga kiring va imkoniyatlarni kashf eting.
        </p>

        <div className="role-switch">
          <button
            type="button"
            className={role === "student" ? "selected" : ""}
            onClick={() => setRole("student")}
          >
            <GraduationCap size={17} />
            Talaba
          </button>

          <button
            type="button"
            className={role === "company" ? "selected" : ""}
            onClick={() => setRole("company")}
          >
            <Building2 size={17} />
            Kompaniya
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>Email manzili</label>

          <div className="auth-input">
            <Mail size={17} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              required
            />
          </div>

          <label>Parol</label>

          <div className="auth-input">
            <Lock size={17} />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Parolingiz"
              required
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Parolni ko'rsatish"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Kirilmoqda..." : "Kirish"}
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>

        <p className="auth-switch-text">
          Hisobingiz yo'qmi? <Link to="/register">Ro'yxatdan o'ting</Link>
        </p>

        <Link to="/" className="auth-back">
          ← Bosh sahifaga qaytish
        </Link>
      </section>

      <p className="auth-footnote">
        © 2026 UniWork · Talabalar uchun yangi imkoniyatlar
      </p>
    </main>
  );
}
