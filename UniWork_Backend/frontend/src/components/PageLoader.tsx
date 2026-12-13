import { Loader } from "./ui";

/** Shown while a route's code is loading (React.lazy + Suspense). */
export default function PageLoader() {
  return (
    <div className="page-width page-body">
      <Loader label="Sahifa yuklanmoqda..." />
    </div>
  );
}
