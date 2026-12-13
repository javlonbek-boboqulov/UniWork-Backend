import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, KeyRound } from "lucide-react";

import PageBand from "../components/PageBand";
import { Button, Input } from "../components/ui";
import { api, errorMessageWithRetry, setSession, setStoredUser } from "../services/api";
import { useCurrentUser } from "../services/currentUser";
import { MAX_PASSWORD, MIN_PASSWORD, passwordFormError } from "../services/passwords";

type TokenResponse = { access_token: string; token_type: string };

export default function Settings() {
  const { user, setUser } = useCurrentUser();
  const temporary = Boolean(user.must_change_password);
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const problem = passwordFormError(currentPassword, newPassword, confirmPassword);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    try {
      const data = await api.post<TokenResponse>("/users/me/password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      // The change revokes every older token, including the one this page
      // used, so the new token from the response must replace it.
      setSession(data.access_token);
      if (temporary) {
        // The API cleared the flag; unlock the rest of the app.
        const updated = { ...user, must_change_password: false };
        setUser(updated);
        setStoredUser(updated);
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Parol o'zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi.");
    } catch (err) {
      // A wrong current password is 403: the API client does not log out.
      setError(errorMessageWithRetry(err, "Parolni o'zgartirib bo'lmadi."));
    } finally {
      setSaving(false);
    }
  }

  const type = showPassword ? "text" : "password";
  const toggle = (
    <Button
      variant="ghost"
      iconOnly
      onClick={() => setShowPassword((value) => !value)}
      aria-label={showPassword ? "Parollarni yashirish" : "Parollarni ko'rsatish"}
      aria-pressed={showPassword}
    >
      {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
    </Button>
  );

  return (
    <>
      <PageBand title="Sozlamalar" sub="Hisob xavfsizligi. Ism, email va ko'nikmalar Profil sahifasida." />

      {temporary && (
        <div className="page-width forced-password">
          <p className="notice company-status-notice company-status-pending" role="alert">
            <strong>Vaqtinchalik parol.</strong> Admin sizga vaqtinchalik parol berdi. Davom etish uchun o'zingiz biladigan yangi parol o'rnating.
          </p>
        </div>
      )}

      <div className="page-width page-body cabinet-grid">
        <form className="sheet profile-form cabinet-main" onSubmit={changePassword}>
          <h2 className="form-title">
            <KeyRound size={22} aria-hidden="true" /> Parolni o'zgartirish
          </h2>

          <Input
            id="current-password"
            label={temporary ? "Vaqtinchalik parol" : "Joriy parol"}
            type={type}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            maxLength={MAX_PASSWORD}
            disabled={saving}
            required
            trailing={toggle}
          />
          <Input
            id="new-password"
            label="Yangi parol"
            hint={`Kamida ${MIN_PASSWORD} ta belgi.`}
            type={type}
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            maxLength={MAX_PASSWORD}
            disabled={saving}
            required
          />
          <Input
            id="confirm-password"
            label="Yangi parolni takrorlang"
            type={type}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            maxLength={MAX_PASSWORD}
            disabled={saving}
            required
          />

          {error && <p className="notice notice-error" role="alert">{error}</p>}
          {success && <p className="notice notice-success" role="status">{success}</p>}

          <div className="form-actions">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saqlanmoqda..." : "Parolni o'zgartirish"}
            </Button>
          </div>
        </form>

        <aside className="cabinet-side">
          <section className="sheet side-card" aria-labelledby="security-note-title">
            <h2 id="security-note-title">Nima bo'ladi</h2>
            <p className="side-text">
              Parol o'zgargach, boshqa qurilmalardagi barcha kirishlar yopiladi. Shu qurilmada esa ishni davom ettirasiz.
            </p>
            <Link to="/profile" className="text-link">Profilga o'tish</Link>
          </section>
        </aside>
      </div>
    </>
  );
}
