import LoadingScreen from "../ui/LoadingScreen.jsx";

export default function ChartLoadingFallback({ label = "chart" }) {
  return (
    <section aria-label={`Loading ${label}`} className="overview-card chart-loading-card">
      <LoadingScreen label={`Loading ${label}…`} />
    </section>
  );
}
