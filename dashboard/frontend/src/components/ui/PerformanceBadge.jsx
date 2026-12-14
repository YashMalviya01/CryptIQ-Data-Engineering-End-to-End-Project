import { formatPercentage, toFiniteNumber } from "../../utils/formatters.js";

export default function PerformanceBadge({ value }) {
  const number = toFiniteNumber(value);
  const tone =
    number === null || number === 0
      ? "neutral"
      : number > 0
        ? "positive"
        : "negative";

  return (
    <span className={`performance-change performance-change--${tone}`}>
      {formatPercentage(value)}
    </span>
  );
}
