import { useEffect, useState } from "react";
import { Copy, Download, ExternalLink } from "lucide-react";

import { Button, Loader, Tag, TextArea } from "./ui";
import { api, documentExtension, downloadBlob, errorMessage } from "../services/api";
import { type CompanyVerification, REGISTRY_LINKS, formatFileSize } from "../services/companyVerification";
import { formatDate } from "../services/labels";
import {
  CHECK_MARK,
  REGISTRY_FIELDS,
  type RegistryCheck,
  type RegistryField,
  approveConfirmText,
  overallVerdict,
  registryStatusLabel,
} from "../services/registry";

/** The admin's view also carries the register comparison. */
type AdminVerification = CompanyVerification & { registry_check: RegistryCheck };

/** What the company wrote and what the register says, per field. */
function fieldValues(verification: AdminVerification, key: RegistryField): [string, string] {
  const entry = verification.registry_check.entry;
  switch (key) {
    case "registered_on":
      return [formatDate(verification.registered_on), entry ? formatDate(entry.registered_on) : "—"];
    case "status":
      // The form has no status: only the register says whether it is active.
      return ["—", entry ? registryStatusLabel(entry.status) : "—"];
    case "legal_address":
      return [verification.legal_address, entry?.legal_address ?? "—"];
    default:
      return [verification[key], entry ? entry[key] : "—"];
  }
}

function RegistryComparison({ verification }: { verification: AdminVerification }) {
  const check = verification.registry_check;
  const verdict = overallVerdict(check);
  const titleId = `registry-check-${verification.company_id}`;
  return (
    <section className="registry-check" aria-labelledby={titleId}>
      <div className="registry-check-head">
        <h3 id={titleId}>Reyestr bilan solishtirish</h3>
        <Tag tone={verdict.tone}>{verdict.label}</Tag>
      </div>
      <p className={check.overall === "match" ? "muted" : "registry-check-note"}>{verdict.text}</p>
      {check.entry && (
        <ul className="registry-fields">
          {REGISTRY_FIELDS.map(({ key, label }) => {
            const mark = CHECK_MARK[check.fields[key]];
            const [ours, theirs] = fieldValues(verification, key);
            return (
              <li key={key} className={`registry-field registry-field-${check.fields[key]}`}>
                <div className="registry-field-head">
                  <span className="registry-field-label">{label}</span>
                  <Tag tone={mark.tone}>
                    <span aria-hidden="true">{mark.sign}</span> {mark.label}
                  </Tag>
                </div>
                <dl className="registry-field-values">
                  <div><dt>Arizada</dt><dd>{ours}</dd></div>
                  <div><dt>Reyestrda</dt><dd>{theirs}</dd></div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {check.entry && (
        <p className="muted">Manba: {check.entry.source}, {formatDate(check.entry.imported_at)}.</p>
      )}
    </section>
  );
}

const MIN_REASON = 10;

type Props = {
  companyId: number;
  companyName: string;
  status: string | null;
  onDecided: (decision: "approved" | "rejected") => void;
};

/**
 * Everything the admin needs to decide about one company: its papers, the
 * certificate, and where to check the STIR. Rejecting needs a reason the
 * company will see.
 */
export default function AdminCompanyReview({ companyId, companyName, status, onDecided }: Props) {
  const [verification, setVerification] = useState<AdminVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .get<AdminVerification>(`/users/admin/companies/${companyId}/verification`)
      .then(setVerification)
      .catch((err) => setError(errorMessage(err, "Arizani yuklab bo'lmadi.")))
      .finally(() => setLoading(false));
  }, [companyId]);

  async function download() {
    if (!verification) return;
    try {
      const blob = await api.file(`/users/admin/companies/${companyId}/verification/document`);
      downloadBlob(blob, `kompaniya-${companyId}-guvohnoma.${documentExtension(verification.document_content_type)}`);
    } catch (err) {
      setError(errorMessage(err, "Hujjatni yuklab bo'lmadi."));
    }
  }

  async function copyStir() {
    if (!verification) return;
    try {
      await navigator.clipboard.writeText(verification.stir);
      setCopied(true);
    } catch {
      setError("Nusxalab bo'lmadi: STIR'ni qo'lda belgilab oling.");
    }
  }

  async function decide(decision: "approved" | "rejected") {
    if (decision === "rejected" && reason.trim().length < MIN_REASON) {
      setError(`Rad etish sababini yozing (kamida ${MIN_REASON} ta belgi): kompaniya uni ko'radi.`);
      return;
    }
    if (decision === "approved" && !window.confirm(approveConfirmText(companyName, verification?.registry_check ?? null))) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post(`/users/admin/companies/${companyId}/review`, {
        decision,
        reason: decision === "rejected" ? reason.trim() : null,
      });
      onDecided(decision);
    } catch (err) {
      setError(errorMessage(err, "Qarorni saqlab bo'lmadi."));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loader label="Ariza yuklanmoqda..." />;
  if (!verification) return error ? <p className="notice notice-error" role="alert">{error}</p> : null;

  return (
    <div className="company-review">
      <dl className="verification-summary">
        <div><dt>Yuridik nomi</dt><dd>{verification.legal_name}</dd></div>
        <div><dt>STIR</dt><dd>{verification.stir}</dd></div>
        <div><dt>Ro'yxatdan o'tgan</dt><dd>{formatDate(verification.registered_on)}</dd></div>
        <div><dt>Rahbar</dt><dd>{verification.director_name}</dd></div>
        <div><dt>Telefon</dt><dd>{verification.phone}</dd></div>
        <div><dt>Manzil</dt><dd>{verification.legal_address}</dd></div>
        {verification.website && (
          <div>
            <dt>Sayt</dt>
            <dd><a href={verification.website} target="_blank" rel="noopener noreferrer nofollow">{verification.website}</a></dd>
          </div>
        )}
        <div><dt>Yuborilgan</dt><dd>{formatDate(verification.submitted_at)}</dd></div>
      </dl>

      <RegistryComparison verification={verification} />

      <div className="company-review-checks">
        <Button variant="secondary" size="sm" onClick={download}>
          <Download size={16} aria-hidden="true" /> Guvohnoma ({formatFileSize(verification.document_size)})
        </Button>
        <Button variant="secondary" size="sm" onClick={copyStir}>
          <Copy size={16} aria-hidden="true" /> {copied ? "STIR nusxalandi" : "STIR'ni nusxalash"}
        </Button>
        {REGISTRY_LINKS.map((link) => (
          <a key={link.href} className="text-link company-review-link" href={link.href} target="_blank" rel="noopener noreferrer">
            {link.label} <ExternalLink size={14} aria-hidden="true" />
          </a>
        ))}
      </div>
      <p className="muted">
        Reyestrda solishtiring: nomi, ro'yxatdan o'tgan sanasi, faolligi va rahbari guvohnoma hamda yuqoridagi ma'lumotlarga mos kelishi kerak.
      </p>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {rejecting && (
        <TextArea
          id={`review-reason-${companyId}`}
          label="Rad etish sababi"
          hint="Kompaniya buni ko'radi va tuzatib qayta yuboradi."
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          maxLength={1000}
          disabled={busy}
        />
      )}

      <div className="company-row-actions">
        {rejecting ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setRejecting(false)} disabled={busy}>Bekor qilish</Button>
            <Button variant="danger" size="sm" onClick={() => decide("rejected")} disabled={busy}>
              {busy ? "Saqlanmoqda..." : "Rad etishni tasdiqlash"}
            </Button>
          </>
        ) : (
          <>
            {status !== "rejected" && (
              <Button variant="danger" size="sm" onClick={() => setRejecting(true)} disabled={busy}>Rad etish</Button>
            )}
            {status !== "approved" && (
              <Button variant="accent" size="sm" onClick={() => decide("approved")} disabled={busy}>
                {busy ? "Saqlanmoqda..." : "Tasdiqlash"}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
