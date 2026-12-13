/**
 * A company sends its registration details and certificate; an admin checks
 * them (the STIR in the official register) before approving it.
 * Mirrors the backend rules in app/schemas/company.py and
 * app/services/documents.py, so mistakes show before the upload.
 */
export const VERIFICATION_PAGE = "/company/verification";

export type VerificationStatus = "pending" | "approved" | "rejected";

export type CompanyVerification = {
  company_id: number;
  legal_name: string;
  stir: string;
  registered_on: string;
  legal_address: string;
  director_name: string;
  phone: string;
  website: string | null;
  document_content_type: string;
  document_size: number;
  submitted_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  status: VerificationStatus | null;
};

export type VerificationValues = {
  legal_name: string;
  stir: string;
  registered_on: string;
  legal_address: string;
  director_name: string;
  phone: string;
  website: string;
};

export const EMPTY_VERIFICATION: VerificationValues = {
  legal_name: "",
  stir: "",
  registered_on: "",
  legal_address: "",
  director_name: "",
  phone: "",
  website: "",
};

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_ACCEPT = "application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg";
const DOCUMENT_TYPES = ["application/pdf", "image/png", "image/jpeg"];

/** Pages an unapproved company may open: the form, and Settings (password). */
const OPEN_TO_UNAPPROVED = [VERIFICATION_PAGE, "/settings"];

/** Where a company that is not approved yet must go, or null when it may stay. */
export function companyGatePath(
  user: { role: string; company_status?: string | null },
  pathname: string,
): string | null {
  if (user.role !== "company" || user.company_status === "approved") return null;
  return OPEN_TO_UNAPPROVED.includes(pathname) ? null : VERIFICATION_PAGE;
}

export type FieldErrors = Partial<Record<keyof VerificationValues | "document", string>>;

/** Field-by-field problems; an empty object when the form can be sent. */
export function verificationErrors(values: VerificationValues, document: File | null, today = new Date()): FieldErrors {
  const errors: FieldErrors = {};
  if (values.legal_name.trim().length < 2) errors.legal_name = "Kompaniyaning yuridik nomini yozing.";
  if (!/^\d{9}$/.test(values.stir.trim())) errors.stir = "STIR 9 ta raqamdan iborat bo'lishi kerak.";

  if (!values.registered_on) {
    errors.registered_on = "Ro'yxatdan o'tgan sanani tanlang.";
  } else {
    const date = new Date(`${values.registered_on}T00:00:00`);
    if (Number.isNaN(date.getTime())) errors.registered_on = "Sana noto'g'ri.";
    else if (date > today) errors.registered_on = "Sana kelajakda bo'lishi mumkin emas.";
    else if (date.getFullYear() < 1991) errors.registered_on = "Sana 1991-yildan oldin bo'lishi mumkin emas.";
  }

  if (values.legal_address.trim().length < 5) errors.legal_address = "Yuridik manzilni yozing.";
  if (values.director_name.trim().length < 2) errors.director_name = "Rahbarning ismini yozing.";
  if (!/^\+?\d{9,15}$/.test(values.phone.replace(/[\s\-()]/g, ""))) {
    errors.phone = "Telefon raqami noto'g'ri. Masalan: +998 90 123 45 67.";
  }
  const website = values.website.trim();
  if (website && !/^https?:\/\/[^\s/$.?#][^\s]*$/.test(website)) {
    errors.website = "Sayt manzili http:// yoki https:// bilan boshlanishi kerak.";
  }

  if (!document) errors.document = "Davlat ro'yxatidan o'tganlik guvohnomasini yuklang.";
  else if (document.size === 0) errors.document = "Fayl bo'sh.";
  else if (document.size > MAX_DOCUMENT_BYTES) errors.document = "Fayl 5 MB dan katta bo'lmasligi kerak.";
  else if (document.type && !DOCUMENT_TYPES.includes(document.type)) errors.document = "Fayl PDF, PNG yoki JPG bo'lishi kerak.";
  return errors;
}

/** "2,4 MB" / "180 KB" */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Official places to check a STIR. Both take the number on their own form,
 * so the admin copies it there; nothing is sent from UniWork.
 */
export const REGISTRY_LINKS = [
  { label: "Statistika agentligi: korxonalar reyestri", href: "https://stat.uz/uz/" },
  { label: "Soliq: kontragent haqida ma'lumot", href: "https://my.soliq.uz/" },
];
