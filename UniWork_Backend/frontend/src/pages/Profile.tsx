
import { useEffect, useState } from "react";
import {
  User,
  Mail,
  FileText,
  Code,
  Save,
  Loader2,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

const API_URL = "http://127.0.0.1:8000/api/v1";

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

export default function Profile() {
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("uniwork_token");

      if (!token) {
        setError("Tizimga qayta kiring.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Profil ma'lumotlarini yuklab bo'lmadi.");
        }

        const data: UserProfile = await response.json();

        setProfile(data);
        setFullName(data.full_name);
        setEmail(data.email);
        setBio(data.bio ?? "");
        setSkills(data.skills ?? "");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Noma'lum xatolik yuz berdi."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleSave = async () => {
    const token = localStorage.getItem("uniwork_token");

    if (!token) {
      setError("Tizimga qayta kiring.");
      return;
    }

    if (fullName.trim().length < 2) {
      setError("Ism kamida 2 ta belgidan iborat bo‘lishi kerak.");
      return;
    }

    if (!email.trim()) {
      setError("Email manzilni kiriting.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/users/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          bio: bio.trim(),
          skills: skills.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Profilni saqlashda xatolik yuz berdi."
        );
      }

      setProfile(data);
      setFullName(data.full_name);
      setEmail(data.email);
      setBio(data.bio ?? "");
      setSkills(data.skills ?? "");

      setSuccess("Profil muvaffaqiyatli saqlandi!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Saqlashda xatolik yuz berdi."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="profile-loading">
        <Loader2 className="spin" size={28} />
        <p>Profil yuklanmoqda...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="profile-message error">
        <AlertCircle size={18} />
        {error || "Profil topilmadi."}
      </div>
    );
  }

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
