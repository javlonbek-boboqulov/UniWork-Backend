/**
 * Whether a company may post tasks. The backend accepts tasks only from an
 * approved company (POST /tasks answers 403 otherwise), so the UI says so up
 * front instead of letting the company fill in the form first.
 */
export type CompanyStatus = "pending" | "approved" | "rejected";

export type PostingBlock = {
  status: "pending" | "rejected";
  title: string;
  message: string;
};

export const COMPANY_PENDING_MESSAGE =
  "Kompaniyangiz admin tomonidan tekshirilmoqda. Tasdiqlangach topshiriq joylay olasiz.";
export const COMPANY_REJECTED_MESSAGE =
  "Kompaniyangiz admin tomonidan tasdiqlanmadi, shuning uchun topshiriq joylay olmaysiz. " +
  "Ma'lumotlarni aniqlashtirish uchun UniWork administratoriga murojaat qiling.";

/** Id of the notice that explains the block; disabled buttons point to it. */
export const POSTING_BLOCK_ID = "company-status-notice";

/** null when the user may post (an approved company) or is not a company at all. */
export function companyPostingBlock(user: { role: string; company_status?: string | null }): PostingBlock | null {
  if (user.role !== "company" || user.company_status === "approved") return null;
  if (user.company_status === "rejected") {
    return { status: "rejected", title: "Kompaniya tasdiqlanmadi.", message: COMPANY_REJECTED_MESSAGE };
  }
  // "pending", or no status yet: the backend treats both as not approved.
  return { status: "pending", title: "Tekshiruvda.", message: COMPANY_PENDING_MESSAGE };
}
