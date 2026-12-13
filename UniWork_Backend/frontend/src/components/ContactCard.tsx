import { Mail } from "lucide-react";

import { type ContactSide, contactCopy, mailtoHref } from "../services/contact";

type ContactCardProps = {
  email: string;
  /** Who is looking: the card names the other side. */
  viewer: ContactSide;
  taskTitle?: string | null;
};

/**
 * The other side's email after acceptance. Only rendered when the API sent
 * contact_email, which it does only for an accepted application's two sides.
 */
export default function ContactCard({ email, viewer, taskTitle }: ContactCardProps) {
  const { label, hint } = contactCopy(viewer);
  return (
    <div className="contact-card">
      <p className="contact-card-label">{label}</p>
      <a className="contact-card-email" href={mailtoHref(email, taskTitle)}>
        <Mail size={18} aria-hidden="true" />
        <span>{email}</span>
      </a>
      <p className="contact-card-hint">{hint}</p>
    </div>
  );
}
