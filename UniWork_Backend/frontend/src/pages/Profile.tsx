import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Circle, Save } from "lucide-react";

import PageBand from "../components/PageBand";
import { Button, Input, Tag, TextArea } from "../components/ui";
import { api, errorMessageWithRetry, setStoredUser } from "../services/api";
import { profileChecklist } from "../services/cabinet";
import { type CurrentUser, useCurrentUser } from "../services/currentUser";
import { formatDate, roleLabel, splitSkills } from "../services/labels";

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export default function Profile() {
  // ProtectedLayout has already loaded GET /users/me; start from that user.
  const { user, setUser } = useCurrentUser();
  const isStudent = user.role === "student";
  const isCompany = user.role === "company";

  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);
  const [bio, setBio] = useState(user.bio ?? "");
  const [skills, setSkills] = useState(user.skills ?? "");
  const [currentPassword, setCurrentPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // The backend asks for the current password only when the email changes.
  const emailChanged = normalizeEmail(email) !== normalizeEmail(user.email);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (fullName.trim().length < 2) {
      setError("Ism kamida 2 ta belgidan iborat bo'lishi kerak.");
      return;
    }
    if (emailChanged && !currentPassword) {
      setError("Email'ni o'zgartirish uchun joriy parolni kiriting.");
      return;
    }

    setSaving(true);
    try {
      const data = await api.patch<CurrentUser>("/users/me", {
        full_name: fullName.trim(),
        email: normalizeEmail(email),
        bio: bio.trim(),
        skills: skills.trim(),
        ...(emailChanged ? { current_password: currentPassword } : {}),
      });
      setUser(data);
      setStoredUser(data);
      setCurrentPassword("");
      setFullName(data.full_name);
      setEmail(data.email);
      setBio(data.bio ?? "");
      setSkills(data.skills ?? "");
      setSuccess("Profil saqlandi.");
    } catch (err) {
      // A wrong current password is 403: shown here, no logout.
      setError(errorMessageWithRetry(err, "Profilni saqlashda xatolik yuz berdi."));
    } finally {
      setSaving(false);
    }
  }

  const skillTags = splitSkills(skills);
  const checklist = profileChecklist({ full_name: fullName, skills, bio });

  return (
    <>
      <PageBand
        title="Profil"
        sub={isStudent ? "Kompaniyalar arizangiz bilan birga shu ma'lumotlarni ko'radi." : "Hisobingiz haqidagi ma'lumotlar."}
        actions={<span className="profile-avatar" aria-hidden="true">{(fullName.trim().charAt(0) || "?").toUpperCase()}</span>}
      />

      <div className="page-width page-body cabinet-grid">
        <form className="sheet profile-form cabinet-main" onSubmit={save} noValidate>
          <Input
            id="profile-name"
            label={isCompany ? "Kompaniya nomi" : "To'liq ism"}
            autoComplete={isCompany ? "organization" : "name"}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            maxLength={120}
            disabled={saving}
            required
          />

          <Input
            id="profile-email"
            label="Email manzili"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={saving}
            required
          />

          {emailChanged && (
            <Input
              id="profile-current-password"
              label="Joriy parol"
              hint="Email'ni o'zgartirish uchun parolingizni tasdiqlang."
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={saving}
              required
            />
          )}

          <TextArea
            id="profile-bio"
            label={isCompany ? "Kompaniya haqida" : "Bio"}
            hint={isStudent ? "2–3 gap: kimsiz, nimani yaxshi bilasiz, qanday ishlarni olishni xohlaysiz." : undefined}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            rows={5}
            maxLength={2000}
            disabled={saving}
          />

          {isStudent && (
            <div className="field">
              <Input
                id="profile-skills"
                label="Ko'nikmalar"
                hint="Vergul bilan ajrating. AI Matching shu ro'yxat bo'yicha topshiriq tanlaydi."
                value={skills}
                onChange={(event) => setSkills(event.target.value)}
                placeholder="Python, FastAPI, SQL"
                maxLength={2000}
                disabled={saving}
              />
              {skillTags.length > 0 && (
                <div className="tag-row" aria-label="Ko'nikmalar ko'rinishi">
                  {skillTags.map((skill) => <Tag key={skill}>{skill}</Tag>)}
                </div>
              )}
            </div>
          )}

          {error && <p className="notice notice-error" role="alert">{error}</p>}
          {success && <p className="notice notice-success" role="status">{success}</p>}

          <div className="form-actions">
            <Button type="submit" variant="primary" disabled={saving}>
              <Save size={18} aria-hidden="true" />
              {saving ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </div>
        </form>

        <aside className="cabinet-side">
          <section className="sheet side-card" aria-labelledby="account-title">
            <h2 id="account-title">Hisob</h2>
            <dl className="info-list">
              <div><dt>Hisob turi</dt><dd>{roleLabel(user.role)}</dd></div>
              {user.created_at && <div><dt>Ro'yxatdan o'tgan</dt><dd>{formatDate(user.created_at)}</dd></div>}
            </dl>
            <Link to="/settings" className="text-link">Parolni o'zgartirish</Link>
          </section>

          {isStudent && (
            <section className="sheet side-card" aria-labelledby="checklist-title">
              <h2 id="checklist-title">Profil to'liqligi</h2>
              <ul className="checklist">
                {checklist.map((check) => (
                  <li key={check.label} className={check.done ? "done" : "todo"}>
                    {check.done ? <Check size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
                    {check.label}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
