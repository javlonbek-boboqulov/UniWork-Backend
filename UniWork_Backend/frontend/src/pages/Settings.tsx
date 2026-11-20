import { useState } from "react";
import {
  User,
  Lock,
  Bell,
  ShieldCheck,
  Save,
  Eye,
  EyeOff,
} from "lucide-react";

function Settings() {
  const [activeTab, setActiveTab] = useState("profile");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [applicationNotifications, setApplicationNotifications] =
    useState(true);
  const [showPassword, setShowPassword] = useState(false);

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

              <div className="settings-password">
                <label>Joriy parol</label>
                <div className="password-input">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Parolingizni kiriting"
                    disabled
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <small>
                  Parolni o‘zgartirish funksiyasi hozircha ishlab chiqilmoqda.
                </small>
              </div>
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