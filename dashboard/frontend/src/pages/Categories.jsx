import { Suspense, useMemo } from "react";
import { Boxes, ChartNoAxesCombined, Coins, TrendingUp } from "lucide-react";
import ChartLoadingFallback from "../components/charts/ChartLoadingFallback.jsx";
import {
  LazyDistributionBarChart as DistributionBarChart,
  LazyHorizontalBarChart as HorizontalBarChart,
} from "../components/charts/lazyCharts.jsx";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import MetricCard from "../components/ui/MetricCard.jsx";
import PerformanceBadge from "../components/ui/PerformanceBadge.jsx";
import SearchableDataTable from "../components/ui/SearchableDataTable.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import {
  formatCompactUSD,
  formatCount,
  formatPercentage,
  toFiniteNumber,
} from "../utils/formatters.js";
import { normalizeDistribution } from "../utils/distributions.js";
import { formatTimestamp } from "../utils/formatTimestamp.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function categoryChartRows(rows, valueField, idPrefix) {
  return Array.isArray(rows)
    ? rows
        .filter(isRecord)
        .map((category, index) => ({
          key: `${category.category_id ?? idPrefix}-${index}`,
          label:
            typeof category.category_name === "string" &&
            category.category_name.trim()
              ? category.category_name
              : "Unavailable",
          value: toFiniteNumber(category[valueField]),
        }))
        .filter((category) => category.value !== null)
    : [];
}

function getCoinIds(value) {
  if (Array.isArray(value)) {
    return value
      .filter((id) => typeof id === "string" || typeof id === "number")
      .map(String);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function resolveCoinName(coinId, metadata) {
  let coin;
  if (Array.isArray(metadata)) {
    coin = metadata.find(
      (entry) =>
        isRecord(entry) &&
        String(entry.coin_id ?? entry.id ?? "") === coinId,
    );
  } else if (isRecord(metadata) && isRecord(metadata[coinId])) {
    coin = metadata[coinId];
  }
  const name = coin?.coin_name ?? coin?.name;
  return typeof name === "string" && name.trim() ? name : null;
}

function categoryName(value) {
  return typeof value === "string" && value.trim() ? value : "Unavailable";
}

function TopCoins({ value, metadata }) {
  const coinIds = getCoinIds(value);
  if (!coinIds.length) {
    return "Unavailable";
  }

  return (
    <div className="top-coin-list">
      {coinIds.map((coinId) => {
        const name = resolveCoinName(coinId, metadata);
        return (
          <span className="top-coin-tag" key={coinId} title={`Coin ID: ${coinId}`}>
            {name ?? `ID: ${coinId}`}
          </span>
        );
      })}
    </div>
  );
}

export default function Categories() {
  const { data } = useDashboard();
  const intelligence = data.category_intelligence;
  const categories = useMemo(
    () =>
      Array.isArray(intelligence?.categories)
        ? intelligence.categories.filter(isRecord)
        : [],
    [intelligence?.categories],
  );
  const topByMarketCap = Array.isArray(intelligence?.top_by_market_cap)
    ? intelligence.top_by_market_cap.filter(isRecord)
    : [];
  const topByVolume = Array.isArray(intelligence?.top_by_volume)
    ? intelligence.top_by_volume.filter(isRecord)
    : [];
  const topGrowing = Array.isArray(intelligence?.top_growing)
    ? intelligence.top_growing.filter(isRecord)
    : [];
  const topDeclining = Array.isArray(intelligence?.top_declining)
    ? intelligence.top_declining.filter(isRecord)
    : [];

  const chartData = useMemo(
    () => ({
      marketCap: categoryChartRows(
        intelligence?.top_by_market_cap,
        "market_cap_usd",
        "market-cap",
      ),
      volume: categoryChartRows(
        intelligence?.top_by_volume,
        "volume_24h_usd",
        "volume",
      ),
      growing: categoryChartRows(
        intelligence?.top_growing,
        "market_cap_change_percentage_24h",
        "growing",
      ),
      declining: categoryChartRows(
        intelligence?.top_declining,
        "market_cap_change_percentage_24h",
        "declining",
      ),
    }),
    [intelligence],
  );

  const distribution = normalizeDistribution(
    intelligence?.performance_distribution,
    {
      labelFields: [
        "category_performance",
        "performance",
        "classification",
        "label",
        "name",
      ],
      valueFields: [
        "count",
        "category_count",
        "total_categories",
        "total",
        "value",
        "percentage",
        "share",
      ],
    },
  );
  const distributionFormatter =
    distribution[0]?.valueFormat === "percentage"
      ? (value) => formatPercentage(value, { showSign: false })
      : formatCount;
  const coinMetadata = data.market_overview?.known_coin_metadata;

  const columns = useMemo(
    () => [
      {
        key: "category_name",
        label: "Category",
        sortValue: (category) => category.category_name,
        render: (value, category) => (
          <div className="table-primary-secondary">
            <strong>
              {typeof value === "string" && value.trim()
                ? value
                : "Unavailable"}
            </strong>
            <small>
              {category.category_id !== null &&
              category.category_id !== undefined
                ? String(category.category_id)
                : "ID unavailable"}
            </small>
          </div>
        ),
      },
      {
        key: "description",
        label: "Description",
        sortable: false,
        render: (value) => (
          <span className="description-cell" title={typeof value === "string" ? value : undefined}>
            {typeof value === "string" && value.trim() ? value : "Unavailable"}
          </span>
        ),
      },
      {
        key: "market_cap_usd",
        label: "Market cap",
        sortType: "number",
        align: "right",
        render: (value) => formatCompactUSD(value),
      },
      {
        key: "volume_24h_usd",
        label: "24h volume",
        sortType: "number",
        align: "right",
        render: (value) => formatCompactUSD(value),
      },
      {
        key: "market_cap_change_percentage_24h",
        label: "24h change",
        sortType: "number",
        align: "right",
        render: (value) => <PerformanceBadge value={value} />,
      },
      {
        key: "category_turnover_percentage",
        label: "Turnover",
        sortType: "number",
        align: "right",
        render: (value) =>
          formatPercentage(value, { showSign: false }),
      },
      {
        key: "category_performance",
        label: "Performance",
        render: (value) =>
          typeof value === "string" && value.trim() ? (
            <span className="classification-badge">{value}</span>
          ) : (
            "Unavailable"
          ),
      },
      {
        key: "top_3_coins_id",
        label: "Top coin IDs",
        sortable: false,
        render: (value) => <TopCoins metadata={coinMetadata} value={value} />,
      },
      {
        key: "updated_at",
        label: "Updated",
        sortType: "date",
        render: (value) => formatTimestamp(value) ?? "Unavailable",
      },
    ],
    [coinMetadata],
  );

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <p className="page-kicker">MARKET GROUPS</p>
          <h2>Category Intelligence</h2>
          <p className="page-description">
            Compare category-level market coverage and observed performance. Category
            market caps may overlap.
          </p>
        </div>
      </div>

      <div className="category-kpi-grid">
        <MetricCard
          icon={Boxes}
          label="Total categories"
          value={formatCount(intelligence?.total_categories)}
        />
        <MetricCard
          icon={Coins}
          label="Largest by market cap"
          value={categoryName(topByMarketCap[0]?.category_name)}
          detail={formatCompactUSD(topByMarketCap[0]?.market_cap_usd)}
        />
        <MetricCard
          icon={ChartNoAxesCombined}
          label="Highest volume"
          value={categoryName(topByVolume[0]?.category_name)}
          detail={formatCompactUSD(topByVolume[0]?.volume_24h_usd)}
        />
        <MetricCard
          icon={TrendingUp}
          label="Fastest growing"
          value={categoryName(topGrowing[0]?.category_name)}
          detail={
            topGrowing[0] ? (
              <PerformanceBadge
                value={topGrowing[0].market_cap_change_percentage_24h}
              />
            ) : (
              "Unavailable"
            )
          }
          valueTone={
            toFiniteNumber(topGrowing[0]?.market_cap_change_percentage_24h) > 0
              ? "positive"
              : undefined
          }
        />
      </div>

      <Suspense fallback={<ChartLoadingFallback label="category visualizations" />}>
        <section
          aria-label="Category performance visualizations"
          className="category-chart-grid"
        >
          <HorizontalBarChart
            color="#818CF8"
            description="Category market capitalization in USD"
            rows={chartData.marketCap}
            title="Largest categories by market cap"
            valueFormatter={formatCompactUSD}
          />
          <HorizontalBarChart
            color="#38BDF8"
            description="Category 24h trading volume in USD"
            rows={chartData.volume}
            title="Highest-volume categories"
            valueFormatter={formatCompactUSD}
          />
          <HorizontalBarChart
            color="#10B981"
            description="Reported 24h market-cap change"
            rows={chartData.growing}
            title="Top-growing categories"
            valueFormatter={formatPercentage}
          />
          <HorizontalBarChart
            color="#F43F5E"
            description="Reported 24h market-cap change"
            rows={chartData.declining}
            title="Top-declining categories"
            valueFormatter={formatPercentage}
          />
          <HorizontalBarChart
            color="#A78BFA"
            description="Distribution values from the API"
            rows={distribution}
            title="Category performance distribution"
            valueFormatter={distributionFormatter}
          />
        </section>
      </Suspense>

      <section aria-label="Category directory" className="overview-card table-card">
        <div className="overview-card-heading">
          <div>
            <h3>Category directory</h3>
            <p>Category descriptions are displayed as plain text.</p>
          </div>
        </div>
        <SearchableDataTable
          caption="Cryptocurrency categories"
          columns={columns}
          emptyMessage="No categories are available in this snapshot."
          pageSizeOptions={[10, 25, 50]}
          rowKey="category_id"
          rows={categories}
          searchFields={[
            "category_id",
            "category_name",
            "description",
            "category_performance",
          ]}
          searchPlaceholder="Search category name, ID or description"
        />
      </section>

      <BatchAttribution />
    </div>
  );
}
