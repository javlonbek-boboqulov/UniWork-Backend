import ContactCard from "./ContactCard";
import { Button, Stamp } from "./ui";
import type { MyApplication } from "../services/tasks";

type ApplicationStateProps = {
  application: MyApplication;
  /** The status changed in this session: the stamp plays. */
  fresh?: boolean;
  withdrawing?: boolean;
  onWithdraw: (application: MyApplication) => void;
  taskTitle?: string | null;
};

/**
 * Stamp for an existing application, "Qaytarib olish" while pending, and
 * the company's email once it is accepted.
 */
export default function ApplicationState({ application, fresh = false, withdrawing = false, onWithdraw, taskTitle }: ApplicationStateProps) {
  return (
    <>
    <div className="application-state">
      <Stamp status={application.status} animate={fresh} />
      {application.status === "pending" && (
        <Button variant="danger" size="sm" onClick={() => onWithdraw(application)} disabled={withdrawing}>
          {withdrawing ? "Qaytarilmoqda..." : "Qaytarib olish"}
        </Button>
      )}
    </div>
    {application.contact_email && (
      <ContactCard email={application.contact_email} viewer="student" taskTitle={taskTitle} />
    )}
    </>
  );
}
