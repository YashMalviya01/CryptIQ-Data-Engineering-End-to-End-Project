export default function LoadingScreen({ label = "Loading" }) {
  return (
    <div aria-live="polite" className="status-screen" role="status">
      <span aria-hidden="true" className="loading-spinner" />
      <span>{label}</span>
    </div>
  );
}
