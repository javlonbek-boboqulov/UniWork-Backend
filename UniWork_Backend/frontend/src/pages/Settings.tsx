import { useState } from "react";
import {
  User,
  Lock,
  Bell,
  ShieldCheck,
  Save,
  Eye,
  EyeOff,
  KeyRound,
} from "lucide-react";

import {
  ApiError,
  api,
  errorMessage,
  formatRetryAfter,
  setSession,
} from "../services/api";

import {
  MAX_PASSWORD,
  MIN_PASSWORD,
  passwordFormError,
} from "../services/passwords";

type TokenResponse = { access_token: string; token_type: string };

function passwordChangeErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 429 && err.retryAfter) {
    return `Juda ko'p muvaffaqiyatsiz urinish. ${formatRetryAfter(err.retryAfter)}dan keyin qayta urinib ko'ring.`;
  }
  return errorMessage(err, "Parolni o‘zgartirib bo‘lmadi.");
}

function Settings() {
  const [activeTab, setActiveTab] = useState("profile");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [applicationNotifications, setApplicationNotifications] =
    useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    const problem = passwordFormError(currentPassword, newPassword, confirmPassword);
    if (problem) {
      setPasswordError(problem);
      return;
    }

    setChangingPassword(true);

    try {
      const data = await api.post<TokenResponse>("/users/me/password", {
        current_password: currentPassword,
        new_password: newPassword,
      });

      // The change revokes every older token, including the one this page
      // used, so the new token from the response must replace it.
      setSession(data.access_token);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(
        "Parol o‘zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi."
      );
    } catch (err) {
      // A wrong current password is 403: the API client does not log out.
      setPasswordError(passwordChangeErrorMessage(err));
    } finally {
      setChangingPassword(false);
    }
  }

  const tabs = [
    { id: "profile", label: "Umumiy", icon: User },
    { id: "security", label: "Xavfsizlik", icon: Lock },
    { id: "notifications", label: "Bildirishnomalar", icon: Bell },
  ];

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <span className="section-label">SHAXSIY KABINET</span>
        <h1>Sozlamalar</h1>
        <p>Hisobingiz va platforma sozlamalarini boshqaring.</p>
      </div>

      <div className="settings-layout">
        <div className="settings-tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                className={activeTab === tab.id ? "active" : ""}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={18} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="settings-content">
          {activeTab === "profile" && (
            <div>
              <h2>Umumiy sozlamalar</h2>
              <p>Hisobingiz haqidagi asosiy ma’lumotlar.</p>

              <div className="settings-info">
                <User size={20} />
                <div>
                  <strong>Shaxsiy profil</strong>
                  <span>
                    Ism, email va boshqa ma’lumotlarni Profil bo‘limida
                    o‘zgartirishingiz mumkin.
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div>
              <h2>Xavfsizlik</h2>
              <p>Hisobingiz xavfsizligini nazorat qiling.</p>

              <div className="settings-info">
                <ShieldCheck size={22} />
                <div>
                  <strong>Hisob himoyasi</strong>
                  <span>
                    Parolingizni hech kimga bermang va hisobingizdan
                    foydalanib bo‘lgach tizimdan chiqing.
                  </span>
                </div>
              </div>

              <form className="settings-password" onSubmit={changePassword}>
                <label htmlFor="current-password">Joriy parol</label>
                <div className="password-input">
                  <input
                    id="current-password"
                    type={showPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Joriy parolingiz"
                    autoComplete="current-password"
                    maxLength={MAX_PASSWORD}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Parollarni ko‘rsatish"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                <label htmlFor="new-password">Yangi parol</label>
                <div className="password-input">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={`Kamida ${MIN_PASSWORD} ta belgi`}
                    autoComplete="new-password"
                    maxLength={MAX_PASSWORD}
                    required
                  />
                </div>

                <label htmlFor="confirm-password">Yangi parolni tasdiqlang</label>
                <div className="password-input">
                  <input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Yangi parolni qayta kiriting"
                    autoComplete="new-password"
                    maxLength={MAX_PASSWORD}
                    required
                  />
                </div>

                {passwordError && (
                  <p className="settings-message error">{passwordError}</p>
                )}
                {passwordSuccess && (
                  <p className="settings-message success">{passwordSuccess}</p>
                )}

                <button
                  className="settings-submit"
                  type="submit"
                  disabled={changingPassword}
                >
                  <KeyRound size={16} />
                  {changingPassword ? "Saqlanmoqda..." : "Parolni o‘zgartirish"}
                </button>

                <small>
                  Parol o‘zgargach boshqa qurilmalardagi barcha sessiyalar
                  yopiladi.
                </small>
              </form>
            </div>
          )}

          {activeTab === "notifications" && (
            <div>
              <h2>Bildirishnomalar</h2>
              <p>Qanday xabarlarni olishni tanlang.</p>

              <div className="notification-option">
                <div>
                  <strong>Email bildirishnomalar</strong>
                  <span>Yangiliklar va muhim xabarlar.</span>
                </div>

                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                />
              </div>

              <div className="notification-option">
                <div>
                  <strong>Ariza bildirishnomalari</strong>
                  <span>Arizalaringiz holati o‘zgarganda.</span>
                </div>

                <input
                  type="checkbox"
                  checked={applicationNotifications}
                  onChange={(e) =>
                    setApplicationNotifications(e.target.checked)
                  }
                />
              </div>

              <div className="settings-info">
                <Bell size={20} />
                <div>
                  <strong>Bildirishnoma sozlamalari</strong>
                  <span>
                    Tanlovlar hozircha faqat ushbu sahifada amal qiladi.
                    Serverda saqlash funksiyasi hali ulanmagan.
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="settings-footer">
            <span>UniWork · Hisob sozlamalari</span>
            <Save size={17} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;