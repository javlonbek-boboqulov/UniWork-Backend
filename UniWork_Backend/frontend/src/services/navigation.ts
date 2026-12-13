/**
 * Which phone tab stands for the current page. Pages without a tab of their
 * own belong to the nearest one: earnings is reached from the dashboard,
 * settings from the profile, a task page from the list it came from.
 */
const SECTIONS: Record<string, { tab: string; paths: RegExp }[]> = {
  student: [
    { tab: "/dashboard", paths: /^\/(dashboard|earnings)(\/|$)/ },
    { tab: "/tasks", paths: /^\/tasks(\/|$)/ },
    { tab: "/applications", paths: /^\/applications(\/|$)/ },
    { tab: "/profile", paths: /^\/(profile|settings)(\/|$)/ },
  ],
  company: [
    { tab: "/company/tasks/new", paths: /^\/company\/tasks\/new\/?$/ },
    { tab: "/company/dashboard", paths: /^\/company(\/|$)/ },
    { tab: "/profile", paths: /^\/(profile|settings)(\/|$)/ },
  ],
};

/** The tab path to mark as current, or null when none fits. */
export function activeTab(role: string, pathname: string): string | null {
  return SECTIONS[role]?.find((section) => section.paths.test(pathname))?.tab ?? null;
}
