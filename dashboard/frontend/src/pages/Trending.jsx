import { Suspense, useMemo } from "react";
import { Flame, Sparkles, TrendingUp } from "lucide-react";
import ChartLoadingFallback from "../components/charts/ChartLoadingFallback.jsx";
import { LazyHorizontalBarChart as HorizontalBarChart } from "../components/charts/lazyCharts.jsx";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import EntityIdentity from "../components/ui/EntityIdentity.jsx";
import MetricCard from "../components/ui/MetricCard.jsx";
import PerformanceBadge from "../components/ui/PerformanceBadge.jsx";
import SearchableDataTable from "../components/ui/SearchableDataTable.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import {
  formatBTC,
  formatCompactUSD,
  formatCount,
  formatPercentage,
  formatCryptoPrice,
  toFiniteNumber,
} from "../utils/formatters.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function coinLabel(coin) {
  if (typeof coin.coin_name === "string" && coin.coin_name.trim()) {
    return coin.coin_name;
  }
  if (typeof coin.symbol === "string" && coin.symbol.trim()) {
    return coin.symbol.toUpperCase();
  }
  return coin.coin_id === null || coin.coin_id === undefined
    ? "Unavailable"
    : String(coin.coin_id);
}

function getTopPositivePerformer(coins) {
  return coins
    .map((coin, index) => ({
      coin,
      index,
      change: toFiniteNumber(coin.price_change_percentage_24h),
    }))
    .filter((entry) => entry.change !== null && entry.change > 0)
    .sort(
      (left, right) =>
        right.change - left.change || left.index - right.index,
    )[0]?.coin;
}

export default function Trending() {
  const { data } = useDashboard();
  const trending = data.trending_coins;
  const coins = useMemo(
    () =>
      Array.isArray(trending?.coins)
        ? trending.coins.filter(isRecord)
        : [],
    [trending?.coins],
  );
  const highestRankedCoin = useMemo(
    () =>
      coins
        .map((coin, index) => ({
          coin,
          index,
          rank: toFiniteNumber(coin.trending_rank),
        }))
        .filter((entry) => entry.rank !== null && entry.rank >= 0)
        .sort(
          (left, right) =>
            left.rank - right.rank || left.index - right.index,
        )[0]?.coin,
    [coins],
  );
  const topPositivePerformer = useMemo(
    () => getTopPositivePerformer(coins),
    [coins],
  );

  const classificationDistribution = useMemo(() => {
    const counts = new Map();
    coins.forEach((coin) => {
      if (
        typeof coin.trending_classification === "string" &&
        coin.trending_classification.trim()
      ) {
        const label = coin.trending_classification.trim();
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
    });
    return [...counts.entries()]
      .map(([label, value]) => ({ label, value, key: label }))
      .sort((left, right) => right.value - left.value);
  }, [coins]);

  const performanceRows = useMemo(
    () =>
      coins.flatMap((coin, index) => {
        const value = toFiniteNumber(coin.price_change_percentage_24h);
        return value === null
          ? []
          : [
              {
                key: `${coin.coin_id ?? "coin"}-${index}`,
                label: coinLabel(coin),
                value,
              },
            ];
      }),
    [coins],
  );

  const columns = useMemo(
    () => [
      {
        key: "trending_rank",
        label: "Trending rank",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "coin_name",
        label: "Asset",
        sortValue: (coin) => coin.coin_name,
        render: (_value, coin) => (
          <EntityIdentity
            className="coin-identity"
            imageUrl={coin.image_url}
            name={coin.coin_name}
            secondary={
              typeof coin.symbol === "string"
                ? coin.symbol.toUpperCase()
                : undefined
            }
            secondaryFallback="Symbol unavailable"
          />
        ),
      },
      {
        key: "market_cap_rank",
        label: "Market-cap rank",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "price_usd",
        label: "Price (USD)",
        sortType: "number",
        align: "right",
        render: (value) => formatCryptoPrice(value),
      },
      {
        key: "price_btc",
        label: "Price (BTC)",
        sortType: "number",
        align: "right",
        render: (value) => formatBTC(value),
      },
      {
        key: "price_change_percentage_24h",
        label: "24h change",
        sortType: "number",
        align: "right",
        render: (value) => <PerformanceBadge value={value} />,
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
        label: "24h volume",
        sortType: "number",
        align: "right",
        render: (value) => formatCompactUSD(value),
      },
      {
        key: "market_turnover_percentage",
        label: "Turnover",
        sortType: "number",
        align: "right",
        render: (value) =>
          formatPercentage(value, { showSign: false }),
      },
      {
        key: "trending_classification",
        label: "Trending classification",
        render: (value) =>
          typeof value === "string" && value.trim() ? (
            <span className="classification-badge">{value}</span>
          ) : (
            "Unavailable"
          ),
      },
      {
        key: "market_momentum",
        label: "Market momentum",
        render: (value) =>
          typeof value === "string" && value.trim() ? (
            <span className="classification-badge classification-badge--quiet">
              {value}
            </span>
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
          <p className="page-kicker">DISCOVERY</p>
          <h2>Trending Coins</h2>
          <p className="page-description">
            Trending popularity is distinct from market-cap rank and investment
            performance.
          </p>
        </div>
      </div>

      <div className="trending-kpi-grid">
        <MetricCard
          icon={Flame}
          label="Trending coins"
          value={formatCount(trending?.total_trending)}
        />
        <MetricCard
          icon={Sparkles}
          label="Highest trending rank"
          value={highestRankedCoin ? coinLabel(highestRankedCoin) : "Unavailable"}
          detail={
            highestRankedCoin
              ? `Trending rank ${formatCount(highestRankedCoin.trending_rank)} · Market-cap rank ${formatCount(highestRankedCoin.market_cap_rank)}`
              : "Unavailable"
          }
        />
        <MetricCard
          icon={TrendingUp}
          label="Top positive 24h performer"
          value={
            topPositivePerformer
              ? coinLabel(topPositivePerformer)
              : "Unavailable"
          }
          detail={
            topPositivePerformer ? (
              <PerformanceBadge
                value={topPositivePerformer.price_change_percentage_24h}
              />
            ) : (
              "No positive performer available"
            )
          }
          valueTone={topPositivePerformer ? "positive" : undefined}
        />
      </div>

      <Suspense fallback={<ChartLoadingFallback label="trending visualizations" />}>
        <section
          aria-label="Trending coin visualizations"
          className="trending-chart-grid"
        >
          <HorizontalBarChart
            color="#10B981"
            description="24h price change among records with an observed value"
            maximumRows={Math.max(performanceRows.length, 1)}
            rows={performanceRows}
            title="Trending coin 24h performance"
            valueFormatter={formatPercentage}
          />
          <HorizontalBarChart
            color="#A78BFA"
            description="Counts grouped by classifications present in this snapshot"
            maximumRows={Math.max(classificationDistribution.length, 1)}
            rows={classificationDistribution}
            title="Trending classification distribution"
            valueFormatter={formatCount}
          />
        </section>
      </Suspense>

      <section aria-label="Trending coin rankings" className="overview-card table-card">
        <div className="overview-card-heading">
          <div>
            <h3>Trending rankings</h3>
            <p>
              Trending rank measures discovery popularity; market-cap rank and market
              performance are separate fields.
            </p>
          </div>
        </div>
        <SearchableDataTable
          caption="Trending cryptocurrency rankings"
          columns={columns}
          emptyMessage="No trending coins are available in this snapshot."
          pageSizeOptions={[10, 25, 50]}
          rowKey="coin_id"
          rows={coins}
          searchFields={[
            "coin_name",
            "symbol",
            "coin_id",
            "trending_classification",
            "market_momentum",
          ]}
          searchPlaceholder="Search coin, symbol or classification"
        />
      </section>

      <BatchAttribution />
    </div>
  );
}
