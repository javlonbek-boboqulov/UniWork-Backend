import { useEffect } from "react";
import { pageTitle } from "./pageTitle";

/**
 * Lets a page replace its route title once it knows something more
 * specific (a task's name). Until then, pass nothing and the route title
 * set in App stays.
 */
export function useDocumentTitle(name?: string | null) {
  useEffect(() => {
    if (name?.trim()) document.title = pageTitle(name);
  }, [name]);
}
