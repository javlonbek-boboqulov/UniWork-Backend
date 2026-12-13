import { useState } from "react";
import { Copy, KeyRound, Search } from "lucide-react";

import { Button, EmptyState, Input } from "./ui";
import { api, errorMessage } from "../services/api";
import { useCurrentUser } from "../services/currentUser";
import { roleLabel } from "../services/labels";
import { resetBlockedReason } from "../services/passwordReset";

type FoundUser = { id: number; full_name: string; email: string; role: string };
type Issued = { user_id: number; email: string; temporary_password: string };

/**
 * Admin: give a user who forgot their password a one-time temporary one.
 * The admin never sees the user's real password (only hashes are stored);
 * the temporary one is shown here once and kept only in this component.
 */
export default function AdminPasswordReset() {
  const { user: admin } = useCurrentUser();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoundUser[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = query.trim();
    if (email.length < 3) {
      setError("Emailning kamida 3 ta belgisini yozing.");
      return;
    }
    setSearching(true);
    setError("");
    try {
      setResults(await api.get<FoundUser[]>(`/users/admin/users?email=${encodeURIComponent(email)}`));
    } catch (err) {
      setError(errorMessage(err, "Foydalanuvchilarni qidirib bo'lmadi."));
    } finally {
      setSearching(false);
    }
  }

  async function reset(target: FoundUser) {
    const ok = window.confirm(
      `${target.email} uchun vaqtinchalik parol berasizmi?\n\n` +
        "Uning hozirgi paroli ishlamay qoladi va barcha qurilmalardan chiqariladi. " +
        "Kirgach, u o'z parolini o'rnatishi shart bo'ladi."
    );
    if (!ok) return;
    setBusyId(target.id);
    setError("");
    setCopied(false);
    try {
      setIssued(await api.post<Issued>(`/users/admin/users/${target.id}/reset-password`));
    } catch (err) {
      setError(errorMessage(err, "Parolni tiklab bo'lmadi."));
    } finally {
      setBusyId(null);
    }
  }

  async function copy() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.temporary_password);
      setCopied(true);
    } catch {
      setError("Nusxalab bo'lmadi: parolni qo'lda belgilab oling.");
    }
  }

  return (
    <section className="sheet admin-reset" aria-labelledby="admin-reset-title">
      <h2 id="admin-reset-title" className="form-title">
        <KeyRound size={22} aria-hidden="true" /> Parolni tiklash
      </h2>
      <p className="side-text">
        Parollar faqat xesh ko'rinishida saqlanadi: ularni hech kim, admin ham, ko'ra olmaydi. Foydalanuvchi parolini unutsa, unga vaqtinchalik parol bering:
        u kirgach o'z parolini o'rnatadi.
      </p>

      <form className="admin-reset-search" role="search" onSubmit={search}>
        <Input
          id="admin-reset-email"
          label="Foydalanuvchi emaili"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="masalan: aziza@"
          autoComplete="off"
          maxLength={255}
        />
        <Button type="submit" variant="secondary" disabled={searching}>
          <Search size={18} aria-hidden="true" /> {searching ? "Qidirilmoqda..." : "Qidirish"}
        </Button>
      </form>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {issued && (
        <div className="admin-reset-issued" role="status">
          <p>
            <strong>{issued.email}</strong> uchun vaqtinchalik parol. U <strong>faqat hozir</strong> ko'rsatiladi:
          </p>
          <div className="admin-reset-password">
            <code>{issued.temporary_password}</code>
            <Button variant="secondary" size="sm" onClick={copy}>
              <Copy size={16} aria-hidden="true" /> {copied ? "Nusxalandi" : "Nusxalash"}
            </Button>
          </div>
          <p className="muted">
            Uni foydalanuvchiga shaxsan yetkazing. Ochiq chat yoki guruhga yozmang. Kirgach, u o'z parolini o'rnatishi shart.
          </p>
          <Button variant="ghost" size="sm" onClick={() => { setIssued(null); setCopied(false); }}>
            Yopish
          </Button>
        </div>
      )}

      {results && results.length === 0 && (
        <EmptyState title="Topilmadi">Bu email bo'yicha foydalanuvchi yo'q.</EmptyState>
      )}

      {results && results.length > 0 && (
        <ul className="row-list admin-reset-results">
          {results.map((found) => {
            const blocked = resetBlockedReason(found, admin.id);
            return (
              <li key={found.id} className="company-row">
                <div className="company-row-main">
                  <h3>{found.full_name}</h3>
                  <p className="muted">{found.email} · {roleLabel(found.role)}</p>
                  {blocked && <p className="muted">{blocked}</p>}
                </div>
                {!blocked && (
                  <div className="company-row-actions">
                    <Button variant="danger" size="sm" onClick={() => reset(found)} disabled={busyId === found.id}>
                      {busyId === found.id ? "Berilmoqda..." : "Vaqtinchalik parol berish"}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
