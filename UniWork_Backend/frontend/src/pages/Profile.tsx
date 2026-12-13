import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Circle, Save } from "lucide-react";

import PageBand from "../components/PageBand";
import { Button, ButtonLink, ChoiceChips, Input, SkillPicker, TextArea } from "../components/ui";
import { api, errorMessageWithRetry, setStoredUser } from "../services/api";
import { profileChecklist } from "../services/cabinet";
import { safeNextPath } from "../services/redirect";
import { type CurrentUser, useCurrentUser } from "../services/currentUser";
import { CATEGORY_LABELS, formatDate, roleLabel } from "../services/labels";
import {
  STUDY_YEAR_OPTIONS,
  UNIVERSITY_MAX_LENGTH,
  UNIVERSITY_OPTIONS,
  appendSentence,
  bioStarters,
  studyYearLabel,
} from "../services/profileOptions";
import { PROFILE_SKILLS_MAX_LENGTH, SKILL_CATEGORIES, joinSkills, normalizeSkills, skillsForCategory } from "../services/skills";

// Six popular skills of each task category, under the skill search.
const SKILL_SECTIONS = SKILL_CATEGORIES.map((category) => ({
  title: CATEGORY_LABELS[category],
  skills: skillsForCategory(category, 6),
}));

function validUniversity(text: string): string | null {
  return text.length > UNIVERSITY_MAX_LENGTH ? `Ko'pi bilan ${UNIVERSITY_MAX_LENGTH} ta belgi.` : null;
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export default function Profile() {
  // ProtectedLayout has already loaded GET /users/me; start from that user.
  const { user, setUser } = useCurrentUser();
  // Set by "Profilni to'ldirish" on a task, so the student can go back to it.
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  const isStudent = user.role === "student";
  const isCompany = user.role === "company";

  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email);
  const [bio, setBio] = useState(user.bio ?? "");
  const [skills, setSkills] = useState<string[]>(() => normalizeSkills(user.skills));
  const [university, setUniversity] = useState<string | null>(user.university ?? null);
  const [studyYear, setStudyYear] = useState<string | null>(user.study_year ? String(user.study_year) : null);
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
    // noValidate hides the browser bubbles, so ask for validity here: an
    // invalid "Boshqa…" field shows its own message and takes focus.
    if (!event.currentTarget.checkValidity()) return;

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
        ...(isStudent
          ? {
              skills: joinSkills(skills),
              university: university?.trim() || null,
              study_year: studyYear ? Number(studyYear) : null,
            }
          : {}),
        ...(emailChanged ? { current_password: currentPassword } : {}),
      });
      setUser(data);
      setStoredUser(data);
      setCurrentPassword("");
      setFullName(data.full_name);
      setEmail(data.email);
      setBio(data.bio ?? "");
      setSkills(normalizeSkills(data.skills));
      setUniversity(data.university ?? null);
      setStudyYear(data.study_year ? String(data.study_year) : null);
      setSuccess("Profil saqlandi.");
    } catch (err) {
      // A wrong current password is 403: shown here, no logout.
      setError(errorMessageWithRetry(err, "Profilni saqlashda xatolik yuz berdi."));
    } finally {
      setSaving(false);
    }
  }

  const checklist = profileChecklist({
    full_name: fullName,
    skills: joinSkills(skills),
    bio,
    university,
    study_year: studyYear ? Number(studyYear) : null,
  });
  const starters = isStudent
    ? bioStarters({ university, studyYear: studyYear ? Number(studyYear) : null, skills })
    : [];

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

          {isStudent && (
            <>
              <ChoiceChips
                id="profile-university"
                label="Universitet"
                options={UNIVERSITY_OPTIONS}
                value={university}
                onChange={setUniversity}
                otherInputLabel="Universitet nomi"
                otherInputProps={{ maxLength: UNIVERSITY_MAX_LENGTH, autoComplete: "organization" }}
                validateOther={validUniversity}
                disabled={saving}
              />
              <ChoiceChips
                id="profile-year"
                label="Kurs"
                options={STUDY_YEAR_OPTIONS}
                value={studyYear}
                onChange={setStudyYear}
                otherLabel={null}
                formatCustom={(value) => studyYearLabel(Number(value))}
                disabled={saving}
              />
            </>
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
            <div className="field bio-starters">
              <span className="field-label" id="bio-starters-label">Boshlang'ich gaplar</span>
              <div className="chips" role="group" aria-labelledby="bio-starters-label">
                {starters.map((sentence) => (
                  <button
                    key={sentence}
                    type="button"
                    className="chip chip-sentence"
                    onClick={() => setBio((current) => appendSentence(current, sentence))}
                    disabled={saving || bio.includes(sentence)}
                  >
                    + {sentence}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isStudent && (
            <SkillPicker
              id="profile-skills"
              label="Ko'nikmalar"
              hint="AI Matching shu ro'yxat bo'yicha topshiriq tanlaydi."
              value={skills}
              onChange={setSkills}
              sections={SKILL_SECTIONS}
              maxLength={PROFILE_SKILLS_MAX_LENGTH}
              disabled={saving}
            />
          )}

          {error && <p className="notice notice-error" role="alert">{error}</p>}
          {success && <p className="notice notice-success" role="status">{success}</p>}

          <div className="form-actions">
            <Button type="submit" variant="primary" disabled={saving}>
              <Save size={18} aria-hidden="true" />
              {saving ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
            {success && next && (
              <ButtonLink to={next} variant="secondary">Topshiriqqa qaytish</ButtonLink>
            )}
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
