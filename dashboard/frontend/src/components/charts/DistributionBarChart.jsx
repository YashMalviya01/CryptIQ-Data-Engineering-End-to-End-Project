import HorizontalBarChart from "./HorizontalBarChart.jsx";
import {
  formatCount,
  formatPercentage,
} from "../../utils/formatters.js";
import { normalizeDistribution } from "../../utils/distributions.js";

export default function DistributionBarChart({
  title,
  description,
  distribution,
  labelFields,
  valueFields,
  emptyMessage,
  color,
  chartLabel,
}) {
  const rows = normalizeDistribution(distribution, {
    labelFields,
    valueFields,
  });
  const valueFormatter =
    rows[0]?.valueFormat === "percentage"
      ? (value) => formatPercentage(value, { showSign: false })
      : formatCount;

  return (
    <HorizontalBarChart
      chartLabel={chartLabel ?? title}
      color={color}
      description={description}
      emptyMessage={emptyMessage}
      rows={rows}
      title={title}
      valueFormatter={valueFormatter}
    />
  );
}
