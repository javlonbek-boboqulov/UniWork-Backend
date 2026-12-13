import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpenCheck, Search, Upload } from "lucide-react";

import { Button, Input, Tag } from "./ui";
import { ApiError, api, errorMessage } from "../services/api";
import { formatFileSize } from "../services/companyVerification";
import { formatDate } from "../services/labels";
import {
  type RegistryEntry,
  type RegistryImportResult,
  type RegistrySummary,
  importResultText,
  problemPlace,
  registryFileProblem,
  registryStatusLabel,
  stirProblem,
} from "../services/registry";

const FILE_ID = "registry-file";
const STIR_ID = "registry-stir";

/**
 * Admin: the company register. A CSV from an official, lawful source is
 * imported here; each company's papers are then compared with it on the
 * review (components/AdminCompanyReview). Nothing is approved automatically.
 */
export default function AdminRegistry() {
  const [summary, setSummary] = useState<RegistrySummary | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<RegistryImportResult | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const [stir, setStir] = useState("");
  const [stirError, setStirError] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<RegistryEntry | null>(null);
  const [notFound, setNotFound] = useState("");

  const loadSummary = useCallback(
    () =>
      api
        .get<RegistrySummary>("/users/admin/registry/summary")
        .then(setSummary)
        .catch(() => setSummary(null)),
    [],
  );

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = registryFileProblem(file);
    if (problem || !file) {
      setFileError(problem ?? "");
      fileInput.current?.focus();
      return;
    }
    const data = new FormData();
    data.append("file", file);
    setUploading(true);
    setError("");
    setResult(null);
    try {
      setResult(await api.upload<RegistryImportResult>("/users/admin/registry/import", data));
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      loadSummary();
    } catch (err) {
      setError(errorMessage(err, "Reyestrni yuklab bo'lmadi."));
    } finally {
      setUploading(false);
    }
  }

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = stirProblem(stir);
    if (problem) {
      setStirError(problem);
      document.getElementById(STIR_ID)?.focus();
      return;
    }
    setSearching(true);
    setFound(null);
    setNotFound("");
    try {
      setFound(await api.get<RegistryEntry>(`/users/admin/registry?stir=${encodeURIComponent(stir.trim())}`));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(`${stir.trim()}: reyestrda topilmadi.`);
      else setStirError(errorMessage(err, "Qidirib bo'lmadi."));
    } finally {
      setSearching(false);
    }
  }

  return (
    <section className="sheet admin-reset registry" aria-labelledby="registry-title">
      <h2 id="registry-title" className="form-title">
        <BookOpenCheck size={22} aria-hidden="true" /> Korxonalar reyestri
      </h2>
      <p className="side-text">
        Rasmiy va qonuniy olingan reyestr nusxasini CSV qilib yuklang. Kompaniya arizasi u bilan avtomatik solishtiriladi, lekin tasdiqlash
        baribir sizning qaroringiz.
      </p>
      <p className="registry-summary">
        {summary === null
          ? "Reyestr holati yuklanmoqda..."
          : summary.count === 0
            ? "Reyestr hali bo'sh."
            : `${summary.count} ta yozuv · oxirgi import ${formatDate(summary.last_imported_at ?? "")}${summary.last_source ? ` (${summary.last_source})` : ""}`}
      </p>

      <form className="admin-reset-search" onSubmit={upload} noValidate>
        <div className={`field${fileError ? " field-invalid" : ""}`}>
          <label className="field-label" htmlFor={FILE_ID}>Reyestr CSV fayli</label>
          <input
            ref={fileInput}
            id={FILE_ID}
            className="file-input"
            type="file"
            accept=".csv,text/csv"
            disabled={uploading}
            aria-invalid={Boolean(fileError)}
            aria-describedby={fileError ? `${FILE_ID}-error` : `${FILE_ID}-hint`}
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setFileError("");
            }}
          />
          {fileError ? (
            <p className="field-error" id={`${FILE_ID}-error`}>{fileError}</p>
          ) : (
            <p className="field-hint" id={`${FILE_ID}-hint`}>
              {file
                ? `${file.name}, ${formatFileSize(file.size)}`
                : "UTF-8, 10 MB gacha. Ustunlar: stir, legal_name, registered_on, status, director_name, legal_address."}
            </p>
          )}
        </div>
        <Button type="submit" variant="secondary" disabled={uploading}>
          <Upload size={18} aria-hidden="true" /> {uploading ? "Yuklanmoqda..." : "Import qilish"}
        </Button>
      </form>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      {result && (
        <div className="registry-result" role="status">
          <p>
            <strong>{result.source}</strong>: {importResultText(result)}.
          </p>
          {result.problems.length > 0 && (
            <>
              <ul className="registry-problems">
                {result.problems.map((problem, index) => (
                  <li key={`${problem.line}-${index}`}>
                    <Tag tone={problem.level === "warning" ? "amber" : "red"}>
                      {problem.level === "warning" ? "Ogohlantirish" : "Xato"}
                    </Tag>
                    <span>
                      <strong>{problemPlace(problem)}:</strong> {problem.reason}
                    </span>
                  </li>
                ))}
              </ul>
              {result.problems_total > result.problems.length && (
                <p className="muted">
                  Birinchi {result.problems.length} tasi ko'rsatildi, jami {result.problems_total} ta.
                </p>
              )}
            </>
          )}
        </div>
      )}

      <form className="admin-reset-search" role="search" onSubmit={search} noValidate>
        <Input
          id={STIR_ID}
          label="STIR bo'yicha qidirish"
          value={stir}
          onChange={(event) => {
            setStir(event.target.value.replace(/\D/g, "").slice(0, 9));
            setStirError("");
          }}
          error={stirError || undefined}
          inputMode="numeric"
          autoComplete="off"
          placeholder="9 ta raqam"
        />
        <Button type="submit" variant="secondary" disabled={searching}>
          <Search size={18} aria-hidden="true" /> {searching ? "Qidirilmoqda..." : "Qidirish"}
        </Button>
      </form>

      <div aria-live="polite">
        {notFound && <p className="muted">{notFound}</p>}
        {found && (
          <dl className="verification-summary registry-entry">
            <div><dt>STIR</dt><dd>{found.stir}</dd></div>
            <div><dt>Yuridik nomi</dt><dd>{found.legal_name}</dd></div>
            <div><dt>Ro'yxatdan o'tgan</dt><dd>{formatDate(found.registered_on)}</dd></div>
            <div><dt>Holati</dt><dd>{registryStatusLabel(found.status)}</dd></div>
            <div><dt>Rahbar</dt><dd>{found.director_name}</dd></div>
            <div><dt>Manzil</dt><dd>{found.legal_address ?? "—"}</dd></div>
            <div><dt>Manba</dt><dd>{found.source}, {formatDate(found.imported_at)}</dd></div>
          </dl>
        )}
      </div>
    </section>
  );
}
