import { Suspense, useEffect, useMemo, useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import ChartLoadingFallback from "../components/charts/ChartLoadingFallback.jsx";
import {
  LazyHistoricalSeriesChart as HistoricalSeriesChart,
  LazyHorizontalBarChart as HorizontalBarChart,
} from "../components/charts/lazyCharts.jsx";
import SearchableCoinSelect from "../components/ui/SearchableCoinSelect.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import {
  formatCompactUSD,
  formatCount,
  formatCryptoPrice,
  formatPercentage,
  formatUSD,
  toFiniteNumber,
} from "../utils/formatters.js";
import PerformanceBadge from "../components/ui/PerformanceBadge.jsx";
import SearchableDataTable from "../components/ui/SearchableDataTable.jsx";
import { formatTimestamp } from "../utils/formatTimestamp.js";

const historyMetrics = [
  {
    key: "latest_price_usd",
    label: "Latest observed price",
    shortLabel: "Latest price",
    formatAxis: formatCryptoPrice,
    formatValue: formatCryptoPrice,
  },
  {
    key: "observed_avg_price_usd",
    label: "Observed average price",
    shortLabel: "Observed average",
    formatAxis: formatCryptoPrice,
    formatValue: formatCryptoPrice,
  },
  {
    key: "market_cap_usd",
    label: "Market capitalization",
    shortLabel: "Market cap",
    formatAxis: formatCompactUSD,
    formatValue: formatUSD,
  },
  {
    key: "total_volume_usd",
    label: "Trading volume",
    shortLabel: "Trading volume",
    formatAxis: formatCompactUSD,
    formatValue: formatUSD,
  },
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function buildChartRows(records, valueField) {
  if (!Array.isArray(records)) {
    return [];
  }
  return records
    .filter(isRecord)
    .map((record, index) => {
      const name =
        typeof record.coin_name === "string" && record.coin_name.trim()
          ? record.coin_name
          : typeof record.symbol === "string" && record.symbol.trim()
            ? record.symbol.toUpperCase()
            : record.coin_id === null || record.coin_id === undefined
              ? "Unavailable"
              : String(record.coin_id);
      return {
        key: `${record.coin_id ?? name}-${index}`,
        label: name,
        value: toFiniteNumber(record[valueField]),
      };
    })
    .filter((record) => record.value !== null);
}

function buildCoinOptions(history) {
  const options = new Map();
  if (!Array.isArray(history)) {
    return [];
  }

  history.filter(isRecord).forEach((record) => {
    if (record.coin_id === null || record.coin_id === undefined) {
      return;
    }
    const id = String(record.coin_id);
    const name =
      typeof record.coin_name === "string" && record.coin_name.trim()
        ? record.coin_name
        : id;
    const symbol =
      typeof record.symbol === "string" && record.symbol.trim()
        ? ` (${record.symbol.toUpperCase()})`
        : "";
    if (!options.has(id)) {
      options.set(id, { id, label: `${name}${symbol}` });
    }
  });

  return [...options.values()].sort((left, right) =>
    left.label.localeCompare(right.label),
  );
}

export default function Analytics() {
  const { data } = useDashboard();
  const analytics = data.market_analytics;
  const dailyHistory = useMemo(
    () =>
      Array.isArray(analytics?.daily_history)
        ? analytics.daily_history.filter(isRecord)
        : [],
    [analytics?.daily_history],
  );
  const coinOptions = useMemo(
    () => buildCoinOptions(dailyHistory),
    [dailyHistory],
  );
  const [selectedCoinId, setSelectedCoinId] = useState("");
  const [selectedMetricKey, setSelectedMetricKey] = useState(
    historyMetrics[0].key,
  );
  const selectedMetric = historyMetrics.find(
    (metric) => metric.key === selectedMetricKey,
  );

  useEffect(() => {
    if (!coinOptions.some((option) => option.id === selectedCoinId)) {
      setSelectedCoinId(coinOptions[0]?.id ?? "");
    }
  }, [coinOptions, selectedCoinId]);

  const selectedHistory = useMemo(
    () =>
      dailyHistory.filter(
        (record) => String(record.coin_id) === selectedCoinId,
      ),
    [dailyHistory, selectedCoinId],
  );

  const comparisons = useMemo(
    () => ({
      gainers: buildChartRows(
        analytics?.top_gainers,
        "price_change_percentage_24h",
      ),
      losers: buildChartRows(
        analytics?.top_losers,
        "price_change_percentage_24h",
      ),
      mostTraded: buildChartRows(
        analytics?.most_traded,
        "total_volume_usd",
      ),
      largestMarketCap: buildChartRows(
        analytics?.largest_market_cap,
        "market_cap_usd",
      ),
      highestTurnover: buildChartRows(
        analytics?.highest_turnover,
        "market_turnover_percentage",
      ),
    }),
    [analytics],
  );
  const historyColumns = useMemo(
    () => [
      {
        key: "snapshot_date",
        label: "Snapshot date",
        sortType: "date",
        render: (value) => formatTimestamp(value) ?? "Unavailable",
      },
      {
        key: "latest_price_usd",
        label: "Latest observed price",
        sortType: "number",
        align: "right",
        render: (value) => formatCryptoPrice(value),
      },
      {
        key: "observed_min_price_usd",
        label: "Observed min",
        sortType: "number",
        align: "right",
        render: (value) => formatCryptoPrice(value),
      },
      {
        key: "observed_max_price_usd",
        label: "Observed max",
        sortType: "number",
        align: "right",
        render: (value) => formatCryptoPrice(value),
      },
      {
        key: "observed_avg_price_usd",
        label: "Observed average",
        sortType: "number",
        align: "right",
        render: (value) => formatCryptoPrice(value),
      },
      {
        key: "snapshot_count",
        label: "Snapshots",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "market_cap_usd",
        label: "Market cap",
        sortType: "number",
        align: "right",
        render: (value) => formatCompactUSD(value),
      },
      {
        key: "total_volume_usd",
        label: "Volume",
        sortType: "number",
        align: "right",
        render: (value) => formatCompactUSD(value),
      },
      {
        key: "price_change_percentage_24h",
        label: "24h change",
        sortType: "number",
        align: "right",
        render: (value) => <PerformanceBadge value={value} />,
      },
      {
        key: "price_change_percentage_7d",
        label: "7d change",
        sortType: "number",
        align: "right",
        render: (value) => <PerformanceBadge value={value} />,
      },
      {
        key: "market_turnover_percentage",
        label: "Turnover",
        sortType: "number",
        align: "right",
        render: (value) => formatPercentage(value, { showSign: false }),
      },
      {
        key: "market_momentum",
        label: "Momentum",
        render: (value) =>
          typeof value === "string" && value.trim() ? (
            <span className="classification-badge">{value}</span>
          ) : (
            "Unavailable"
          ),
      },
    ],
    [],
  );

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <p className="page-kicker">INSIGHTS</p>
          <h2>Market Analytics</h2>
          <p className="page-description">
            Compare reported leaders and explore observed coin history.
          </p>
        </div>
      </div>

      <Suspense fallback={<ChartLoadingFallback label="market analysis charts" />}>
        <section
          aria-label="Market leader comparisons"
          className="analytics-chart-grid"
        >
          <HorizontalBarChart
            color="#10B981"
            description="Reported 24h price changes"
            rows={comparisons.gainers}
            title="Top gainers"
            valueFormatter={formatPercentage}
          />
          <HorizontalBarChart
            color="#F43F5E"
            description="Reported 24h price changes"
            rows={comparisons.losers}
            title="Top losers"
            valueFormatter={formatPercentage}
          />
          <HorizontalBarChart
            color="#6366F1"
            description="Reported trading volume in USD"
            rows={comparisons.mostTraded}
            title="Most traded"
            valueFormatter={formatCompactUSD}
          />
          <HorizontalBarChart
            color="#818CF8"
            description="Reported market capitalization in USD"
            rows={comparisons.largestMarketCap}
            title="Largest market capitalization"
            valueFormatter={formatCompactUSD}
          />
          <HorizontalBarChart
            color="#38BDF8"
            description="Reported market turnover percentage"
            rows={comparisons.highestTurnover}
            title="Highest market turnover"
            valueFormatter={(value) =>
              formatPercentage(value, { showSign: false })
            }
          />
        </section>
      </Suspense>

      <section
        aria-labelledby="coin-history-title"
        className="overview-card historical-analytics-card"
      >
        <div className="historical-analytics-heading">
          <div className="overview-card-heading">
            <div>
              <h3 id="coin-history-title">Historical coin performance</h3>
              <p>
                Observed snapshot values by date; price ranges are not official daily OHLC.
              </p>
            </div>
            <span className="history-days-badge">
              {formatCount(analytics?.history_days) === "Unavailable"
                ? "History days unavailable"
                : `${formatCount(analytics?.history_days)} history days`}
            </span>
          </div>
          <div className="history-controls">
            <SearchableCoinSelect
              label="Search historical coin"
              onChange={setSelectedCoinId}
              options={coinOptions}
              value={selectedCoinId}
            />
            <div
              aria-label="Select historical value"
              className="metric-segments history-metric-segments"
              role="group"
            >
              {historyMetrics.map((metric) => (
                <button
                  aria-pressed={metric.key === selectedMetricKey}
                  className={
                    metric.key === selectedMetricKey
                      ? "metric-segment is-active"
                      : "metric-segment"
                  }
                  key={metric.key}
                  onClick={() => setSelectedMetricKey(metric.key)}
                  type="button"
                >
                  {metric.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Suspense fallback={<ChartLoadingFallback label="historical coin chart" />}>
          {selectedHistory.length ? (
            <HistoricalSeriesChart
              metric={selectedMetric}
              observations={selectedHistory}
            />
          ) : (
            <div className="chart-empty-state">
              <div className="empty-state">
                <div className="empty-state-icon">
                  <ChartNoAxesCombined aria-hidden="true" size={23} />
                </div>
                <h2>Coin history unavailable</h2>
                <p>
                  {coinOptions.length
                    ? "Choose a coin with historical observations to view its reported snapshots."
                    : "No coin history is available in this snapshot."}
                </p>
              </div>
            </div>
          )}
        </Suspense>
      </section>

      <section
        aria-label="Historical coin observations"
        className="overview-card table-card"
      >
        <div className="overview-card-heading">
          <div>
            <h3>Observed history records</h3>
            <p>
              Snapshot ranges are observed values, not official daily OHLC figures.
            </p>
          </div>
        </div>
        <SearchableDataTable
          caption="Observed historical coin records"
          columns={historyColumns}
          emptyMessage="No historical observations are available for this coin."
          pageSizeOptions={[10, 25, 50]}
          rowKey={(row, index) =>
            `${row.coin_id ?? "coin"}-${row.snapshot_date ?? "date"}-${index}`
          }
          rows={selectedHistory}
          searchFields={["snapshot_date", "coin_name", "symbol", "market_momentum"]}
          searchPlaceholder="Search observations"
        />
      </section>

      <BatchAttribution />
    </div>
  );
}
