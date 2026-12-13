import { useEffect, useRef, useState } from "react";
import { FileCheck2, Upload } from "lucide-react";

import PageBand from "../components/PageBand";
import { Button, Input, Loader } from "../components/ui";
import { ApiError, api, documentExtension, downloadBlob, errorMessage, setStoredUser } from "../services/api";
import {
  type CompanyVerification as Verification,
  DOCUMENT_ACCEPT,
  EMPTY_VERIFICATION,
  type FieldErrors,
  type VerificationValues,
  formatFileSize,
  verificationErrors,
} from "../services/companyVerification";
import { useCurrentUser } from "../services/currentUser";
import { formatDate } from "../services/labels";

const FIELDS: { key: keyof VerificationValues; label: string; hint?: string; type?: string; inputMode?: "numeric" | "tel"; autoComplete?: string }[] = [
  { key: "legal_name", label: "Yuridik nomi", hint: "Guvohnomadagidek, masalan: \"Acme Soft\" MChJ", autoComplete: "organization" },
  { key: "stir", label: "STIR", hint: "9 ta raqam. Admin uni davlat reyestrida tekshiradi.", inputMode: "numeric" },
  { key: "registered_on", label: "Davlat ro'yxatidan o'tgan sana", type: "date" },
  { key: "legal_address", label: "Yuridik manzil", autoComplete: "street-address" },
  { key: "director_name", label: "Rahbarning F.I.Sh.", autoComplete: "name" },
  { key: "phone", label: "Telefon", hint: "Masalan: +998 90 123 45 67", type: "tel", inputMode: "tel", autoComplete: "tel" },
  { key: "website", label: "Sayt (ixtiyoriy)", hint: "https:// bilan", type: "url", autoComplete: "url" },
];

function valuesFrom(verification: Verification): VerificationValues {
  return {
    legal_name: verification.legal_name,
    stir: verification.stir,
    registered_on: verification.registered_on,
    legal_address: verification.legal_address,
    director_name: verification.director_name,
    phone: verification.phone,
    website: verification.website ?? "",
  };
}

export default function CompanyVerification() {
  const { user, setUser } = useCurrentUser();
  const [current, setCurrent] = useState<Verification | null>(null);
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState<VerificationValues>(EMPTY_VERIFICATION);
  const [document, setDocument] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .get<Verification>("/companies/me/verification")
      .then((data) => {
        setCurrent(data);
        setValues(valuesFrom(data));
      })
      .catch((err) => {
        // 404: nothing sent yet, the empty form is right.
        if (!(err instanceof ApiError && err.status === 404)) {
          setFormError(errorMessage(err, "Arizani yuklab bo'lmadi."));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const status = current?.status ?? user.company_status;
  const showForm = !current || editing || status === "rejected";

  function update(key: keyof VerificationValues, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const problems = verificationErrors(values, document);
    setErrors(problems);
    const first = Object.keys(problems)[0];
    if (first) {
      window.document.getElementById(first === "document" ? "verification-document" : `verification-${first}`)?.focus();
      return;
    }

    const data = new FormData();
    Object.entries(values).forEach(([key, value]) => data.append(key, value.trim()));
    data.append("document", document as File);

    setSending(true);
    try {
      const saved = await api.upload<Verification>("/companies/me/verification", data);
      setCurrent(saved);
      setEditing(false);
      setDocument(null);
      const updated = { ...user, company_status: saved.status ?? "pending" };
      setUser(updated);
      setStoredUser(updated);
    } catch (err) {
      setFormError(errorMessage(err, "Arizani yuborib bo'lmadi."));
    } finally {
      setSending(false);
    }
  }

  async function downloadMine() {
    if (!current) return;
    try {
      const blob = await api.file("/companies/me/verification/document");
      downloadBlob(blob, `guvohnoma.${documentExtension(current.document_content_type)}`);
    } catch (err) {
      setFormError(errorMessage(err, "Hujjatni yuklab bo'lmadi."));
    }
  }

  if (loading) {
    return (
      <div className="page-width page-body">
        <Loader label="Ariza yuklanmoqda..." />
      </div>
    );
  }

  return (
    <>
      <PageBand
        title="Kompaniyani tasdiqlash"
        sub="Talabalar faqat haqiqiy korxonalar bilan ishlashi uchun admin har bir kompaniyani tekshiradi."
      />

      <div className="page-width page-body cabinet-grid">
        <div className="cabinet-main cabinet-stack">
          {current && status === "pending" && !editing && (
            <section className="sheet verification-state" aria-labelledby="verification-state-title">
              <h2 id="verification-state-title"><FileCheck2 size={22} aria-hidden="true" /> Ariza tekshirilmoqda</h2>
              <p>
                {formatDate(current.submitted_at)} kuni yuborildi. Admin STIR'ni davlat reyestrida tekshirib, guvohnoma bilan solishtiradi.
                Tasdiqlangach topshiriq joylay olasiz.
              </p>
              <dl className="verification-summary">
                <div><dt>Yuridik nomi</dt><dd>{current.legal_name}</dd></div>
                <div><dt>STIR</dt><dd>{current.stir}</dd></div>
                <div><dt>Hujjat</dt><dd>{formatFileSize(current.document_size)}</dd></div>
              </dl>
              <div className="form-actions">
                <Button variant="secondary" onClick={downloadMine}>Hujjatni yuklab olish</Button>
                <Button variant="ghost" onClick={() => setEditing(true)}>Ma'lumotlarni yangilash</Button>
              </div>
            </section>
          )}

          {status === "rejected" && current?.rejection_reason && (
            <p className="notice notice-error" role="alert">
              <strong>Ariza rad etildi.</strong> Sabab: {current.rejection_reason} Ma'lumotlarni tuzatib, qayta yuboring.
            </p>
          )}

          {formError && <p className="notice notice-error" role="alert">{formError}</p>}

          {showForm && (
            <form className="sheet profile-form" onSubmit={send} noValidate>
              <h2 className="form-title">Korxona ma'lumotlari</h2>
              {FIELDS.map((field) => (
                <Input
                  key={field.key}
                  id={`verification-${field.key}`}
                  label={field.label}
                  hint={field.hint}
                  error={errors[field.key]}
                  type={field.type ?? "text"}
                  inputMode={field.inputMode}
                  autoComplete={field.autoComplete}
                  value={values[field.key]}
                  onChange={(event) => update(field.key, event.target.value)}
                  disabled={sending}
                  maxLength={field.key === "stir" ? 9 : 300}
                />
              ))}

              <div className={`field${errors.document ? " field-invalid" : ""}`}>
                <label className="field-label" htmlFor="verification-document">
                  Davlat ro'yxatidan o'tganlik guvohnomasi
                </label>
                <input
                  ref={fileInput}
                  id="verification-document"
                  className="file-input"
                  type="file"
                  accept={DOCUMENT_ACCEPT}
                  disabled={sending}
                  aria-invalid={Boolean(errors.document)}
                  aria-describedby={errors.document ? "verification-document-error" : "verification-document-hint"}
                  onChange={(event) => {
                    setDocument(event.target.files?.[0] ?? null);
                    setErrors((previous) => ({ ...previous, document: undefined }));
                  }}
                />
                {errors.document ? (
                  <p className="field-error" id="verification-document-error">{errors.document}</p>
                ) : (
                  <p className="field-hint" id="verification-document-hint">
                    {document ? `${document.name}, ${formatFileSize(document.size)}` : "PDF, PNG yoki JPG, 5 MB gacha."}
                  </p>
                )}
              </div>

              <div className="form-actions">
                {editing && (
                  <Button variant="ghost" onClick={() => setEditing(false)} disabled={sending}>Bekor qilish</Button>
                )}
                <Button type="submit" variant="accent" disabled={sending}>
                  <Upload size={18} aria-hidden="true" />
                  {sending ? "Yuborilmoqda..." : current ? "Qayta yuborish" : "Tekshiruvga yuborish"}
                </Button>
              </div>
            </form>
          )}
        </div>

        <aside className="cabinet-side">
          <section className="sheet side-card" aria-labelledby="verification-why-title">
            <h2 id="verification-why-title">Nega kerak</h2>
            <p className="side-text">
              Talabalar ishini va vaqtini firibgarlardan himoya qilish uchun. Admin STIR'ni Statistika agentligi va Soliq qo'mitasi
              reyestrlarida tekshiradi: korxona mavjudmi, faolmi, qachondan beri ishlaydi.
            </p>
            <p className="side-text">Hujjatni faqat siz va UniWork admini ko'ra oladi.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
