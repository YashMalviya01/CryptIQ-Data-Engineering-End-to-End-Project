import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import EmptyState from "../ui/EmptyState.jsx";
import { formatPercentage, toFiniteNumber } from "../../utils/formatters.js";

const dominanceMetrics = [
  { key: "btc_dominance", label: "Bitcoin", color: "#F7931A" },
  { key: "eth_dominance", label: "Ethereum", color: "#818CF8" },
  { key: "other_coins_dominance", label: "Other cryptocurrencies", color: "#34D399" },
];

function DominanceTooltip({ active, payload }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="market-chart-tooltip">
      <span>{point.label}</span>
      <strong>{formatPercentage(point.value, { showSign: false })}</strong>
    </div>
  );
}

export default function MarketDominanceChart({ metrics }) {
  const data = dominanceMetrics.map((metric) => ({
    ...metric,
    value: toFiniteNumber(metrics?.[metric.key]),
  }));
  const hasValidValues = data.every(
    (metric) => metric.value !== null && metric.value >= 0,
  );
  const total = hasValidValues
    ? data.reduce((sum, metric) => sum + metric.value, 0)
    : null;
  const isConsistent =
    total !== null && Number.isFinite(total) && total > 0 && Math.abs(total - 100) <= 1;
  const chartData = isConsistent
    ? data.map(({ key, ...metric }) => ({ ...metric, key }))
    : [];

  return (
    <section aria-labelledby="dominance-title" className="overview-card dominance-card">
      <div className="overview-card-heading">
        <div>
          <h3 id="dominance-title">Market dominance</h3>
          <p>Share of reported global market value</p>
        </div>
      </div>

      <div
        aria-label={
          isConsistent
            ? data
                .map(
                  (metric) =>
                    `${metric.label} ${formatPercentage(metric.value, { showSign: false })}`,
                )
                .join(", ")
            : "Market dominance chart unavailable"
        }
        className="dominance-chart"
        role="img"
      >
        {isConsistent ? (
          <ResponsiveContainer height="100%" width="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                innerRadius="62%"
                isAnimationActive={false}
                nameKey="label"
                outerRadius="88%"
                paddingAngle={2}
                stroke="none"
              >
                {chartData.map((entry) => (
                  <Cell fill={entry.color} key={entry.key} />
                ))}
              </Pie>
              <Tooltip content={<DominanceTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-empty-state chart-empty-state--compact">
            <EmptyState
              description={
                hasValidValues
                  ? "Reported shares do not form a consistent market composition."
                  : "All three reported dominance values are required and must be non-negative."
              }
              title="Dominance chart unavailable"
            />
          </div>
        )}
      </div>

      <ul aria-label="Market dominance values" className="dominance-legend">
        {data.map((metric) => (
          <li key={metric.key}>
            <span className="dominance-legend-label">
              <span
                aria-hidden="true"
                className="dominance-swatch"
                style={{ backgroundColor: metric.color }}
              />
              {metric.label}
            </span>
            <strong>
              {metric.value === null || metric.value < 0
                ? "Unavailable"
                : formatPercentage(metric.value, { showSign: false })}
            </strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
