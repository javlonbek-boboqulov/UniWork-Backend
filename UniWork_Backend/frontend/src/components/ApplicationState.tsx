import { Button, Stamp } from "./ui";
import type { MyApplication } from "../services/tasks";

type ApplicationStateProps = {
  application: MyApplication;
  /** The status changed in this session: the stamp plays. */
  fresh?: boolean;
  withdrawing?: boolean;
  onWithdraw: (application: MyApplication) => void;
};

/** Stamp for an existing application, plus "Qaytarib olish" while pending. */
export default function ApplicationState({ application, fresh = false, withdrawing = false, onWithdraw }: ApplicationStateProps) {
  return (
    <div className="application-state">
      <Stamp status={application.status} animate={fresh} />
      {application.status === "pending" && (
        <Button variant="danger" size="sm" onClick={() => onWithdraw(application)} disabled={withdrawing}>
          {withdrawing ? "Qaytarilmoqda..." : "Qaytarib olish"}
        </Button>
      )}
    </div>
  );
}
