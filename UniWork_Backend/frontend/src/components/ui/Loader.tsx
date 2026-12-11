export default function Loader({ label = "Yuklanmoqda..." }: { label?: string }) {
  return (
    <div className="loader" role="status">
      <span className="loader-line" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
