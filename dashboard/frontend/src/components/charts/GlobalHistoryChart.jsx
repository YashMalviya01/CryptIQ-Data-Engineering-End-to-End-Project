import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import EmptyState from "../ui/EmptyState.jsx";
import {
  formatCompactUSD,
  formatPercentage,
  formatUSD,
  toFiniteNumber,
} from "../../utils/formatters.js";
import { formatTimestamp } from "../../utils/formatTimestamp.js";

const metrics = [
  {
    key: "total_market_cap_usd",
    label: "Market capitalization",
    shortLabel: "Market cap",
    formatAxis: formatCompactUSD,
    formatTooltip: formatUSD,
  },
  {
    key: "total_volume_usd",
    label: "Trading volume",
    shortLabel: "Trading volume",
    formatAxis: formatCompactUSD,
    formatTooltip: formatUSD,
  },
  {
    key: "btc_dominance",
    label: "Bitcoin dominance",
    shortLabel: "Bitcoin",
    formatAxis: (value) => formatPercentage(value, { showSign: false }),
    formatTooltip: (value) => formatPercentage(value, { showSign: false }),
  },
  {
    key: "eth_dominance",
    label: "Ethereum dominance",
    shortLabel: "Ethereum",
    formatAxis: (value) => formatPercentage(value, { showSign: false }),
    formatTooltip: (value) => formatPercentage(value, { showSign: false }),
  },
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function formatAxisTime(value) {
  const date = new Date(Number(value));
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

function HistoryTooltip({ active, payload, metric }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="market-chart-tooltip">
      <span>{formatTimestamp(point.ingested_at) ?? "Timestamp unavailable"}</span>
      <strong>{metric.formatTooltip(point.value)}</strong>
    </div>
  );
}

export default function GlobalHistoryChart({ history }) {
  const [selectedKey, setSelectedKey] = useState(metrics[0].key);
  const selectedMetric = metrics.find((metric) => metric.key === selectedKey);
  const chartData = useMemo(() => {
    if (!Array.isArray(history)) {
      return [];
    }

    return history
      .map((observation, sourceIndex) => {
        if (!isRecord(observation) || !observation.ingested_at) {
          return null;
        }
        const timestamp = new Date(observation.ingested_at).getTime();
        const value = toFiniteNumber(observation[selectedKey]);
        if (!Number.isFinite(timestamp) || value === null) {
          return null;
        }

        return {
          timestamp,
          ingested_at: observation.ingested_at,
          value,
          sourceIndex,
        };
      })
      .filter(Boolean)
      .sort(
        (left, right) =>
          left.timestamp - right.timestamp || left.sourceIndex - right.sourceIndex,
      );
  }, [history, selectedKey]);

  return (
    <section aria-labelledby="history-chart-title" className="overview-card history-card">
      <div className="overview-card-heading history-card-heading">
        <div>
          <h3 id="history-chart-title">Global market history</h3>
          <p>Historical batch snapshots</p>
        </div>
        <div aria-label="Select historical metric" className="metric-segments" role="group">
          {metrics.map((metric) => (
            <button
              aria-pressed={selectedKey === metric.key}
              className={selectedKey === metric.key ? "metric-segment is-active" : "metric-segment"}
              key={metric.key}
              onClick={() => setSelectedKey(metric.key)}
              type="button"
            >
              {metric.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {chartData.length ? (
        <div
          aria-label={`${selectedMetric.label} history`}
          className="history-chart"
          role="img"
        >
          <ResponsiveContainer height="100%" width="100%">
            <AreaChart
              accessibilityLayer
              data={chartData}
              margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
            >
              <CartesianGrid
                horizontal
                stroke="#263143"
                strokeDasharray="3 5"
                vertical={false}
              />
              <XAxis
                axisLine={{ stroke: "#263143" }}
                dataKey="timestamp"
                domain={["dataMin", "dataMax"]}
                minTickGap={28}
                scale="time"
                tick={{ fill: "#94A3B8", fontSize: 10 }}
                tickFormatter={formatAxisTime}
                tickLine={false}
                type="number"
              />
              <YAxis
                axisLine={false}
                tick={{ fill: "#94A3B8", fontSize: 10 }}
                tickFormatter={selectedMetric.formatAxis}
                tickLine={false}
                width={76}
              />
              <Tooltip
                content={<HistoryTooltip metric={selectedMetric} />}
                cursor={{ stroke: "#64748B", strokeDasharray: "3 4" }}
              />
              <Area
                activeDot={{ r: 4, fill: "#A5B4FC", stroke: "#090D16", strokeWidth: 2 }}
                connectNulls={false}
                dataKey="value"
                dot={
                  chartData.length <= 18
                    ? { r: 3, fill: "#818CF8", stroke: "#090D16", strokeWidth: 2 }
                    : false
                }
                fill="#6366F1"
                fillOpacity={0.12}
                isAnimationActive={false}
                name={selectedMetric.label}
                stroke="#818CF8"
                strokeWidth={2}
                type="linear"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="chart-empty-state">
          <EmptyState
            description="No valid timestamped observations are available for this metric."
            title="History unavailable"
          />
        </div>
      )}
    </section>
  );
}
