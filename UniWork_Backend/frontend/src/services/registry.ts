/**
 * The company register (backend: app/services/registry.py). An admin imports
 * a CSV from an official source; each company's papers are compared with it
 * field by field. The comparison only informs: the admin still decides.
 */
import type { TagTone } from "../components/ui";

export type FieldCheck = "match" | "mismatch" | "missing";
export type Overall = "match" | "partial" | "not_found";
export type RegistryField = "legal_name" | "registered_on" | "director_name" | "status" | "legal_address";

export type RegistryEntry = {
  stir: string;
  legal_name: string;
  registered_on: string;
  status: string;
  director_name: string;
  legal_address: string | null;
  source: string;
  imported_at: string;
};

export type RegistryCheck = {
  overall: Overall;
  fields: Record<RegistryField, FieldCheck>;
  entry: RegistryEntry | null;
};

export type RegistryProblem = { line: number; reason: string; level: "error" | "warning" };

export type RegistryImportResult = {
  added: number;
  updated: number;
  problems: RegistryProblem[];
  problems_total: number;
  source: string;
};

export type RegistrySummary = {
  count: number;
  last_imported_at: string | null;
  last_source: string | null;
};

export const MAX_REGISTRY_BYTES = 10 * 1024 * 1024;

/** Order and wording of the compared fields. */
export const REGISTRY_FIELDS: { key: RegistryField; label: string }[] = [
  { key: "legal_name", label: "Yuridik nomi" },
  { key: "registered_on", label: "Ro'yxatdan o'tgan sana" },
  { key: "director_name", label: "Rahbar" },
  { key: "status", label: "Faoliyat holati" },
  { key: "legal_address", label: "Yuridik manzil" },
];

/** The sign is decorative; the word says the same for screen readers. */
export const CHECK_MARK: Record<FieldCheck, { sign: string; label: string; tone: TagTone }> = {
  match: { sign: "✅", label: "mos", tone: "green" },
  mismatch: { sign: "⚠️", label: "mos emas", tone: "amber" },
  missing: { sign: "—", label: "reyestrda yo'q", tone: "default" },
};

const STATUS_LABELS: Record<string, string> = {
  active: "Faol",
  liquidated: "Tugatilgan",
  inactive: "Faoliyatsiz",
};

export function registryStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export const NOT_FOUND_TEXT = "Reyestrda topilmadi: stat.uz'da qo'lda tekshiring.";

/** The fields that disagree with the register, in display order. */
export function mismatchedFields(check: RegistryCheck): string[] {
  return REGISTRY_FIELDS.filter(({ key }) => check.fields[key] === "mismatch").map(({ label }) => label);
}

/** The coloured verdict above the field list. */
export function overallVerdict(check: RegistryCheck): { label: string; tone: TagTone; text: string } {
  if (check.overall === "match") {
    return { label: "Reyestr bilan mos", tone: "green", text: "Hamma maydon mos va kompaniya faol." };
  }
  if (check.overall === "not_found") {
    return { label: "Reyestrda yo'q", tone: "red", text: NOT_FOUND_TEXT };
  }
  const differs = mismatchedFields(check);
  return {
    label: "Qisman mos",
    tone: "amber",
    text: differs.length
      ? `Mos kelmaydi: ${differs.join(", ")}.`
      : "Ba'zi maydonlar reyestrda ko'rsatilmagan: qo'lda tekshiring.",
  };
}

/** The approval question; when the register disagrees, it says where. */
export function approveConfirmText(companyName: string, check: RegistryCheck | null): string {
  const question = `"${companyName}" kompaniyasini tasdiqlaysizmi? U topshiriq joylay oladi.`;
  if (!check || check.overall === "match") return question;
  if (check.overall === "not_found") return `${question}\n\nDiqqat: bu STIR reyestrda topilmadi.`;
  const differs = mismatchedFields(check);
  const detail = differs.length ? `reyestr bilan mos kelmaydi: ${differs.join(", ")}.` : "reyestr bilan to'liq mos emas.";
  return `${question}\n\nDiqqat: ${detail}`;
}

/** "2 ta qo'shildi, 1 ta yangilandi, 3 ta muammo" */
export function importResultText(result: RegistryImportResult): string {
  const parts = [`${result.added} ta qo'shildi`, `${result.updated} ta yangilandi`];
  if (result.problems_total) parts.push(`${result.problems_total} ta muammo`);
  return parts.join(", ");
}

/** Why the chosen file cannot be sent, or null. */
export function registryFileProblem(file: File | null): string | null {
  if (!file) return "CSV faylni tanlang.";
  if (!/\.csv$/i.test(file.name)) return "Fayl .csv bo'lishi kerak.";
  if (file.size === 0) return "Fayl bo'sh.";
  if (file.size > MAX_REGISTRY_BYTES) return "Fayl 10 MB dan katta bo'lmasligi kerak.";
  return null;
}

export function stirProblem(value: string): string | null {
  return /^\d{9}$/.test(value.trim()) ? null : "STIR 9 ta raqamdan iborat bo'lishi kerak.";
}

/** A register problem's place in the file: "3-qator" or "Butun fayl". */
export function problemPlace(problem: RegistryProblem): string {
  return problem.line > 0 ? `${problem.line}-qator` : "Butun fayl";
}
