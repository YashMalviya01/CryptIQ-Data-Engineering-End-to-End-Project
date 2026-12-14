import { AlertCircle } from "lucide-react";

export default function ErrorScreen({
  title = "Something went wrong",
  message = "We couldn't display this content. Please try again.",
  onRetry,
}) {
  return (
    <section aria-labelledby="error-title" className="status-screen error-screen">
      <span className="error-screen-icon">
        <AlertCircle aria-hidden="true" size={21} />
      </span>
      <h2 id="error-title">{title}</h2>
      <p>{message}</p>
      {onRetry && (
        <button className="button button--secondary" onClick={onRetry} type="button">
          Try again
        </button>
      )}
    </section>
  );
}
