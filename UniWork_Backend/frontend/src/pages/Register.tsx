
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Zap, User, Mail, Lock, ArrowRight, GraduationCap, Building2 } from "lucide-react";

export default function Register() {
  const [role, setRole] = useState<"student" | "company">("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    try {
      const response = await fetch("http://127.0.0.1:8000/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: name,
          email,
          password,
          role,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.detail || "Ro‘yxatdan o‘tib bo‘lmadi. Ma’lumotlarni tekshiring.");
        return;
      }

      navigate("/login", { state: { email } });
    } catch {
      setError("Backend server ishlayotganini tekshiring.");
    }
  }

  return (
    <main className="auth-page">
      <Link to="/" className="auth-brand"><span><Zap size={22} fill="currentColor" /></span> UniWork</Link>
      <section className="auth-card register-card">
        <div className="auth-symbol"><GraduationCap size={24} /></div>
        <div className="eyebrow auth-eyebrow">KELAJAGINGIZ SHU YERDAN BOSHLANADI</div>
        <h1>Ro‘yxatdan o‘tish</h1>
        <p className="auth-subtitle">Hisob yarating va yangi imkoniyatlarni kashf eting.</p>

        <div className="role-switch">
          <button type="button" className={role === "student" ? "selected" : ""} onClick={() => setRole("student")}><GraduationCap size={17} /> Talaba</button>
          <button type="button" className={role === "company" ? "selected" : ""} onClick={() => setRole("company")}><Building2 size={17} /> Kompaniya</button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>{role === "student" ? "To‘liq ism" : "Kompaniya nomi"}</label>
          <div className="auth-input"><User size={17} /><input value={name} onChange={e => setName(e.target.value)} placeholder={role === "student" ? "Ism Familiya" : "Kompaniya nomi"} required /></div>
          <label>Email manzili</label>
          <div className="auth-input"><Mail size={17} /><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" required /></div>
          <label>Parol</label>
          <div className="auth-input"><Lock size={17} /><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Kamida 8 ta belgi" minLength={8} required /></div>
          {error && <p className="auth-error">{String(error)}</p>}
          <button className="auth-submit" type="submit">Hisob yaratish <ArrowRight size={17} /></button>
        </form>
        <p className="auth-switch-text">Hisobingiz bormi? <Link to="/login">Kirish</Link></p>
        <Link to="/" className="auth-back">← Bosh sahifaga qaytish</Link>
      </section>
      <p className="auth-footnote">© 2026 UniWork · Imkoniyatingizni ro‘yobga chiqaring</p>
    </main>
  );
}
