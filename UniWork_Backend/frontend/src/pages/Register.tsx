import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";

import AuthShell from "../components/AuthShell";
import RoleSwitch, { type AccountRole } from "../components/RoleSwitch";
import { Button, Input } from "../components/ui";
import { api, errorMessageWithRetry } from "../services/api";
import { safeNextPath } from "../services/redirect";
import { homePathFor } from "../services/roles";
import { signIn } from "../services/session";
import { type FieldErrors, type RegisterField, firstProblem, registerProblems } from "../services/registerForm";

const FIELD_ORDER: readonly RegisterField[] = ["name", "email", "password"];

export default function Register() {
  const [params] = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [role, setRole] = useState<AccountRole>(params.get("role") === "company" ? "company" : "student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<RegisterField>>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    // noValidate: Uzbek messages under the fields instead of the browser's bubbles.
    const problems = registerProblems({ name, email, password, role });
    setFieldErrors(problems);
    const first = firstProblem(FIELD_ORDER, problems);
    if (first) {
      document.getElementById(`register-${first}`)?.focus();
      return;
    }
    setLoading(true);

    try {
      await api.post(
        "/auth/register",
        { full_name: name, email, password, role },
        { token: null }
      );
    } catch (err) {
      setError(errorMessageWithRetry(err, "Ro'yxatdan o'tib bo'lmadi. Ma'lumotlarni tekshiring."));
      setLoading(false);
      return;
    }

    try {
      // Same email and password, straight away: no second login form.
      const profile = await signIn(email, password);
      navigate(next ?? homePathFor(profile.role), { replace: true });
    } catch {
      // The account exists; if signing in fails (e.g. too many attempts),
      // the login page takes over with the email filled in.
      const query = new URLSearchParams();
      if (next) query.set("next", next);
      navigate(`/login${query.size ? `?${query}` : ""}`, { state: { email } });
    } finally {
      setLoading(false);
    }
  }


  const isStudent = role === "student";

  return (
    <AuthShell
      title="Ro'yxatdan o'tish"
      subtitle={isStudent
        ? "Talaba hisobini yarating va topshiriqlarga ariza bering."
        : "Kompaniya hisobini yarating. Admin tasdiqlagach topshiriq joylay olasiz."}
      footer={<>Hisobingiz bormi? <Link to={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Kirish</Link></>}
    >
      <RoleSwitch value={role} onChange={setRole} />

      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <Input
          id="register-name"
          label={isStudent ? "To'liq ism" : "Kompaniya nomi"}
          autoComplete={isStudent ? "name" : "organization"}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setFieldErrors((errors) => ({ ...errors, name: undefined }));
          }}
          error={fieldErrors.name}
          placeholder={isStudent ? "Ism Familiya" : "Kompaniya nomi"}
          required
        />
        <Input
          id="register-email"
          label="Email manzili"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFieldErrors((errors) => ({ ...errors, email: undefined }));
          }}
          error={fieldErrors.email}
          placeholder="email@example.com"
          required
        />
        <Input
          id="register-password"
          label="Parol"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setFieldErrors((errors) => ({ ...errors, password: undefined }));
          }}
          error={fieldErrors.password}
          placeholder="Kamida 8 ta belgi"
          hint="Kamida 8 ta belgi."
          minLength={8}
          required
          trailing={
            <Button
              variant="ghost"
              iconOnly
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"}
              aria-pressed={showPassword}
              aria-controls="register-password"
            >
              {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
            </Button>
          }
        />
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        <Button type="submit" variant="accent" block disabled={loading}>
          {loading ? "Yaratilmoqda..." : "Hisob yaratish"}
        </Button>
      </form>
    </AuthShell>
  );
}
