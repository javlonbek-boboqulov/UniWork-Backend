import { CheckCircle2, Hourglass, XCircle } from "lucide-react";

export type ApplicationStatus = "pending" | "accepted" | "rejected" | "withdrawn";

export const applicationStatusInfo = {
  pending: { label: "Kutilmoqda", className: "pending", icon: Hourglass },
  accepted: { label: "Qabul qilindi", className: "accepted", icon: CheckCircle2 },
  rejected: { label: "Rad etildi", className: "rejected", icon: XCircle },
  withdrawn: { label: "Qaytarib olingan", className: "withdrawn", icon: XCircle },
} satisfies Record<ApplicationStatus, { label: string; className: string; icon: unknown }>;

const TASK_STATUS_LABELS: Record<string, string> = {
  open: "Ochiq",
  in_progress: "Bajarilmoqda",
  completed: "Yakunlangan",
  cancelled: "Bekor qilingan",
};

export function taskStatusLabel(status: string): string {
  return TASK_STATUS_LABELS[status] ?? status;
}
