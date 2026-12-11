import { CheckCircle2, Hourglass, XCircle } from "lucide-react";

import { APPLICATION_STATUS_LABELS, taskStatusLabel } from "./labels";

export { taskStatusLabel };

export type ApplicationStatus = "pending" | "accepted" | "rejected" | "withdrawn";

export const applicationStatusInfo = {
  pending: { label: APPLICATION_STATUS_LABELS.pending, className: "pending", icon: Hourglass },
  accepted: { label: APPLICATION_STATUS_LABELS.accepted, className: "accepted", icon: CheckCircle2 },
  rejected: { label: APPLICATION_STATUS_LABELS.rejected, className: "rejected", icon: XCircle },
  withdrawn: { label: APPLICATION_STATUS_LABELS.withdrawn, className: "withdrawn", icon: XCircle },
} satisfies Record<ApplicationStatus, { label: string; className: string; icon: unknown }>;

/** Colour families of the design tokens (see styles/tokens.css). */
export type StatusTone = "amber" | "green" | "red" | "ink";

/**
 * What the stamp says for each state change. A pending application is
 * stamped "Ariza yuborildi" (the student's own action), the rest use the
 * outcome. "completed" is the task's own final state.
 */
export type StampStatus = ApplicationStatus | "completed";

export const stampInfo = {
  pending: { label: "Ariza yuborildi", tone: "amber" },
  accepted: { label: APPLICATION_STATUS_LABELS.accepted, tone: "green" },
  rejected: { label: APPLICATION_STATUS_LABELS.rejected, tone: "red" },
  withdrawn: { label: "Qaytarib olindi", tone: "ink" },
  completed: { label: "Bajarildi", tone: "green" },
} satisfies Record<StampStatus, { label: string; tone: StatusTone }>;

type ApplicationWithTask = {
  status: string;
  task?: { status?: string } | null;
};

/**
 * An accepted application counts as active work only while its task is not
 * cancelled: cancelling a task keeps the accepted application "accepted"
 * (it records who was hired), but nothing is being done or earned any more.
 */
export function isActiveAccepted(application: ApplicationWithTask): boolean {
  return application.status === "accepted" && application.task?.status !== "cancelled";
}
