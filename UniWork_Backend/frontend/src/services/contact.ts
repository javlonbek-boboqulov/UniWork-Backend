/**
 * After an application is accepted the API sends each side the other's
 * email (contact_email). These helpers build what the contact card shows.
 */
export type ContactSide = "student" | "company";

/** A mailto link with the task named in the subject, so the letter has context. */
export function mailtoHref(email: string, taskTitle?: string | null): string {
  const title = taskTitle?.trim();
  const subject = title ? `?subject=${encodeURIComponent(`UniWork: ${title}`)}` : "";
  return `mailto:${email}${subject}`;
}

/** Who the card is about and what to do next, from the viewer's side. */
export function contactCopy(viewer: ContactSide): { label: string; hint: string } {
  return viewer === "student"
    ? {
        label: "Kompaniya bilan bog'lanish",
        hint: "Ish tafsilotlari, muddat va to'lovni shu manzil orqali kompaniya bilan kelishing.",
      }
    : {
        label: "Talaba bilan bog'lanish",
        hint: "Topshiriq tafsilotlari va to'lovni talaba bilan shu manzil orqali kelishing.",
      };
}
