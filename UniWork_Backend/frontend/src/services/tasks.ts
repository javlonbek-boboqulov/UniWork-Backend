import { useCallback, useEffect, useState } from "react";

import { api, errorMessage } from "./api";
import type { ApplicationStatus } from "./statuses";

export type Task = {
  id: number;
  company_id?: number;
  company_name?: string | null;
  title: string;
  description?: string;
  category?: string;
  budget_usd?: number;
  estimated_days?: number;
  skills_required?: string | null;
  status?: string;
  created_at?: string;
};

export type MatchTask = Task & {
  match_score: number;
  matched_skills: string[];
  missing_skills: string[];
  match_reason: string;
};

export type MyApplication = {
  id: number;
  task_id: number;
  status: ApplicationStatus;
  cover_letter?: string | null;
  created_at?: string;
  /** The company's email, only once this application is accepted. */
  contact_email?: string | null;
};

/** The withdraw confirmation: says plainly that the application cannot be sent again. */
/**
 * What the /tasks live region says once a list has loaded or a filter
 * changed: only the count, never the whole list.
 */
export function resultsCountText(count: number, matching: boolean): string {
  return matching ? `${count} ta mos topshiriq` : `${count} ta topshiriq`;
}

export function withdrawConfirmText(title: string): string {
  return (
    `"${title}" uchun arizangizni qaytarib olasizmi?

` +
    "Qaytarib olingan arizani qayta yuborib bo'lmaydi: bu topshiriqqa boshqa ariza bera olmaysiz."
  );
}

/**
 * The signed-in student's applications, by task id. Used to show the
 * stamp instead of an apply button the backend would answer with 409.
 * Pass enabled=false for other roles (the endpoint is student-only).
 */
export function useMyApplications(enabled: boolean) {
  const [byTask, setByTask] = useState<Map<number, MyApplication>>(new Map());
  const [loaded, setLoaded] = useState(!enabled);
  const [error, setError] = useState("");

  const fetchMine = useCallback(
    () =>
      api
        .get<MyApplication[]>("/applications/mine")
        .then((data) => {
          setByTask(new Map((Array.isArray(data) ? data : []).map((item) => [item.task_id, item])));
          setError("");
        })
        .catch((err) => setError(errorMessage(err, "Arizalaringiz holatini yuklab bo'lmadi.")))
        .finally(() => setLoaded(true)),
    []
  );

  useEffect(() => {
    if (enabled) fetchMine();
  }, [enabled, fetchMine]);

  const remember = useCallback((application: MyApplication) => {
    setByTask((previous) => new Map(previous).set(application.task_id, application));
  }, []);

  return { byTask, loaded, error, reload: fetchMine, remember };
}

/** GET /applications/mine: each application with its task. */
export type StudentApplication = MyApplication & {
  created_at: string;
  task: Task;
};

/** GET /tasks/mine: a company's own task with its application counts. */
export type CompanyTask = Task & {
  status: string;
  applications_count: number;
  pending_applications: number;
};
