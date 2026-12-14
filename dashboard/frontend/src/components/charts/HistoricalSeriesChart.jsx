import { useMemo } from "react";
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
import { formatTimestamp } from "../../utils/formatTimestamp.js";
import { toFiniteNumber } from "../../utils/formatters.js";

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

function HistoricalTooltip({ active, payload, metric }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="market-chart-tooltip">
      <span>{formatTimestamp(point.snapshot_date) ?? "Date unavailable"}</span>
      <strong>{metric.formatValue(point.value)}</strong>
    </div>
  );
}

export default function HistoricalSeriesChart({ observations, metric }) {
  const chartData = useMemo(() => {
    if (!Array.isArray(observations)) {
      return [];
    }

    return observations
      .map((observation, sourceIndex) => {
        if (!isRecord(observation) || !observation.snapshot_date) {
          return null;
        }
        const timestamp = new Date(observation.snapshot_date).getTime();
        const value = toFiniteNumber(observation[metric.key]);
        if (!Number.isFinite(timestamp) || value === null) {
          return null;
        }
        return {
          timestamp,
          snapshot_date: observation.snapshot_date,
          value,
          sourceIndex,
        };
      })
      .filter(Boolean)
      .sort(
        (left, right) =>
          left.timestamp - right.timestamp || left.sourceIndex - right.sourceIndex,
      );
  }, [metric.key, observations]);

  if (!chartData.length) {
    return (
      <div className="chart-empty-state">
        <EmptyState
          description="No valid observations are available for this coin and metric."
          title="Historical observations unavailable"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`${metric.label} observations`}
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
            tickFormatter={metric.formatAxis}
            tickLine={false}
            width={76}
          />
          <Tooltip
            content={<HistoricalTooltip metric={metric} />}
            cursor={{ stroke: "#64748B", strokeDasharray: "3 4" }}
          />
          <Area
            activeDot={{ r: 4, fill: "#A5B4FC", stroke: "#090D16", strokeWidth: 2 }}
            dataKey="value"
            dot={
              chartData.length <= 18
                ? { r: 3, fill: "#818CF8", stroke: "#090D16", strokeWidth: 2 }
                : false
            }
            fill="#6366F1"
            fillOpacity={0.12}
            isAnimationActive={false}
            name={metric.label}
            stroke="#818CF8"
            strokeWidth={2}
            type="linear"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
