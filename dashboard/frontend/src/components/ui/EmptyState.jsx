import { CircleDashed } from "lucide-react";

export default function EmptyState({
  icon: Icon = CircleDashed,
  title = "Nothing to display yet",
  description,
}) {
  return (
    <section aria-label={title} className="empty-state">
      <div className="empty-state-icon">
        <Icon aria-hidden="true" size={23} strokeWidth={1.7} />
      </div>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </section>
  );
}
