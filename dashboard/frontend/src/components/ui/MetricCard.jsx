import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

export default function MetricCard({
  label,
  value,
  detail,
  change,
  changeDirection,
  valueTone,
  icon: Icon,
}) {
  const direction =
    changeDirection ??
    (typeof change === "number"
      ? change > 0
        ? "positive"
        : change < 0
          ? "negative"
          : "neutral"
      : "neutral");
  const ChangeIcon =
    direction === "positive"
      ? ArrowUpRight
      : direction === "negative"
        ? ArrowDownRight
        : Minus;
  const valueToneClass =
    valueTone === "positive" || valueTone === "negative"
        ? ` metric-card-value--${valueTone}`
        : "";

  return (
    <article className="metric-card">
      <div className="metric-card-heading">
        <span className="metric-card-label">{label}</span>
        {Icon && (
          <span className="metric-card-icon">
            <Icon aria-hidden="true" size={17} />
          </span>
        )}
      </div>
      <div className={`metric-card-value${valueToneClass}`}>{value}</div>
      {(detail || change !== undefined) && (
        <div className="metric-card-footer">
          {change !== undefined && (
            <span className={`metric-change metric-change--${direction}`}>
              <ChangeIcon aria-hidden="true" size={14} />
              {change}
            </span>
          )}
          {detail && <span className="metric-card-detail">{detail}</span>}
        </div>
      )}
    </article>
  );
}
