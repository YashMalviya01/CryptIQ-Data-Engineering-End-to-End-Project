import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import EmptyState from "../ui/EmptyState.jsx";
import { formatCount, toFiniteNumber } from "../../utils/formatters.js";

function ChartTooltip({ active, payload, valueFormatter }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="market-chart-tooltip">
      <span>{point.label}</span>
      <strong>{valueFormatter(point.value)}</strong>
    </div>
  );
}

export default function HorizontalBarChart({
  title,
  description,
  rows,
  valueFormatter = formatCount,
  color = "#818CF8",
  emptyMessage = "No valid observations are available in this snapshot.",
  maximumRows = 10,
  chartLabel,
}) {
  const chartData = Array.isArray(rows)
    ? rows
        .slice(0, maximumRows)
        .map((row, index) => {
          const value = toFiniteNumber(row?.value);
          if (value === null) {
            return null;
          }
          return {
            label:
              typeof row.label === "string" && row.label.trim()
                ? row.label
                : "Unavailable",
            value,
            key: row.key ?? `${row.label ?? "row"}-${index}`,
          };
        })
        .filter(Boolean)
    : [];
  const chartHeight = Math.max(168, Math.min(300, chartData.length * 31 + 42));

  return (
    <section aria-label={title} className="overview-card horizontal-chart-card">
      <div className="overview-card-heading">
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
      </div>
      {chartData.length ? (
        <div
          aria-label={chartLabel ?? title}
          className="horizontal-bar-chart"
          role="img"
          style={{ height: chartHeight }}
        >
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              accessibilityLayer
              data={chartData}
              layout="vertical"
              margin={{ top: 2, right: 16, bottom: 2, left: 2 }}
            >
              <CartesianGrid
                stroke="#263143"
                strokeDasharray="3 5"
                vertical
              />
              <XAxis
                axisLine={{ stroke: "#263143" }}
                tick={{ fill: "#94A3B8", fontSize: 9 }}
                tickFormatter={valueFormatter}
                tickLine={false}
                type="number"
              />
              <YAxis
                axisLine={false}
                dataKey="label"
                tick={{ fill: "#CBD5E1", fontSize: 10 }}
                tickLine={false}
                tickFormatter={(value) =>
                  value.length > 19 ? `${value.slice(0, 18)}…` : value
                }
                type="category"
                width={115}
              />
              <Tooltip
                content={<ChartTooltip valueFormatter={valueFormatter} />}
                cursor={{ fill: "rgba(148, 163, 184, 0.06)" }}
              />
              <Bar
                barSize={13}
                dataKey="value"
                fill={color}
                isAnimationActive={false}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="chart-empty-state chart-empty-state--compact">
          <EmptyState description={emptyMessage} title="Chart unavailable" />
        </div>
      )}
    </section>
  );
}
