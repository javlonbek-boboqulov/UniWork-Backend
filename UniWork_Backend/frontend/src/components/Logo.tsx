import { Link } from "react-router-dom";

/** "uni" in ink + "work" in red, Unbounded 800. */
export default function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="logo" aria-label="UniWork bosh sahifa">
      uni<span>work</span>
    </Link>
  );
}
