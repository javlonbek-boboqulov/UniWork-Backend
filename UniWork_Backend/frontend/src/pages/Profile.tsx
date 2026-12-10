
import { useState } from "react";
import {
  User,
  Mail,
  FileText,
  Code,
  Save,
  Loader2,
  Lock,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

import { api, errorMessageWithRetry, setStoredUser } from "../services/api";
import { useCurrentUser } from "../services/currentUser";

interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  role: string;
  bio: string | null;
  skills: string | null;
  is_verified: boolean;
  created_at: string;
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export default function Profile() {
  // ProtectedLayout has already loaded GET /users/me; start from that user.
  const { user, setUser } = useCurrentUser();
  const [profile, setProfile] = useState<UserProfile>(user as UserProfile);

  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);
  const [bio, setBio] = useState(user.bio ?? "");
  const [skills, setSkills] = useState(user.skills ?? "");
  const [currentPassword, setCurrentPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // The backend asks for the current password only when the email changes.
  const emailChanged = normalizeEmail(email) !== normalizeEmail(profile.email);

  const handleSave = async () => {
    if (fullName.trim().length < 2) {
      setError("Ism kamida 2 ta belgidan iborat bo‘lishi kerak.");
      return;
    }

    if (!email.trim()) {
      setError("Email manzilni kiriting.");
      return;
    }

    if (emailChanged && !currentPassword) {
      setError("Email'ni o‘zgartirish uchun joriy parolni kiriting.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const data = await api.patch<UserProfile>("/users/me", {
        full_name: fullName.trim(),
        email: normalizeEmail(email),
        bio: bio.trim(),
        skills: skills.trim(),
        ...(emailChanged ? { current_password: currentPassword } : {}),
      });

      setProfile(data);
      setUser(data);
      setStoredUser(data);
      setCurrentPassword("");
      setFullName(data.full_name);
      setEmail(data.email);
      setBio(data.bio ?? "");
      setSkills(data.skills ?? "");

      setSuccess("Profil muvaffaqiyatli saqlandi!");
    } catch (err) {
      // A wrong current password is 403: shown here, no logout.
      setError(errorMessageWithRetry(err, "Profilni saqlashda xatolik yuz berdi."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div>
          <span className="profile-eyebrow">ACCOUNT SETTINGS</span>
          <h1>Mening profilim</h1>
          <p>
            Shaxsiy ma'lumotlaringiz va ko‘nikmalaringizni boshqaring.
          </p>
        </div>

        <div className="profile-avatar">
          {fullName.trim().charAt(0).toUpperCase() || "U"}
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-card-heading">
          <User size={20} />
          <div>
            <h2>Shaxsiy ma'lumotlar</h2>
            <p>Hisobingiz haqidagi asosiy ma'lumotlar</p>
          </div>
        </div>

        <div className="profile-info-grid">
          <div className="profile-field">
            <label htmlFor="full-name">To‘liq ism</label>
            <div className="profile-readonly">
              <User size={17} />
              <input
                id="full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="To‘liq ismingiz"
                maxLength={120}
                disabled={saving}
              />
            </div>
          </div>

          <div className="profile-field">
            <label htmlFor="profile-email">Email manzil</label>
            <div className="profile-readonly">
              <Mail size={17} />
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email manzilingiz"
                disabled={saving}
              />
            </div>
          </div>

          {emailChanged && (
            <div className="profile-field">
              <label htmlFor="profile-current-password">Joriy parol</label>
              <div className="profile-readonly">
                <Lock size={17} />
                <input
                  id="profile-current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Email'ni o‘zgartirish uchun"
                  autoComplete="current-password"
                  maxLength={128}
                  disabled={saving}
                />
              </div>
            </div>
          )}

          <div className="profile-field">
            <label>Foydalanuvchi turi</label>
            <div className="profile-readonly">
              <span>{profile.role}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-card-heading">
          <FileText size={20} />
          <div>
            <h2>Men haqimda</h2>
            <p>O‘zingiz haqingizda qisqacha ma'lumot yozing</p>
          </div>
        </div>

        <div className="profile-field">
          <label htmlFor="profile-bio">Bio</label>
          <textarea
            id="profile-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Masalan: Men backend dasturlashga qiziqaman..."
            rows={5}
            maxLength={2000}
            disabled={saving}
          />
          <span className="profile-hint">{bio.length}/2000</span>
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-card-heading">
          <Code size={20} />
          <div>
            <h2>Mening ko‘nikmalarim</h2>
            <p>
              AI Matching sizga mos topshiriqlarni topishi uchun skills kiriting
            </p>
          </div>
        </div>

        <div className="profile-field">
          <label htmlFor="profile-skills">Skills</label>
          <textarea
            id="profile-skills"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="Python, FastAPI, SQL, JavaScript, React..."
            rows={3}
            maxLength={2000}
            disabled={saving}
          />
          <span className="profile-hint">
            Ko‘nikmalarni vergul bilan ajrating.
          </span>
        </div>
      </div>

      {error && (
        <div className="profile-message error">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="profile-message success">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      <div className="profile-actions">
        <button
          type="button"
          className="profile-save-btn"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <Loader2 className="spin" size={18} />
          ) : (
            <Save size={18} />
          )}

          {saving ? "Saqlanmoqda..." : "O‘zgarishlarni saqlash"}
        </button>
      </div>
    </div>
  );
}
