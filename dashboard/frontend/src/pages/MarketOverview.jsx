import { lazy, Suspense } from "react";
import {
  Activity,
  ArrowLeftRight,
  Bitcoin,
  CircleDollarSign,
  Coins,
  Globe,
} from "lucide-react";
import MarketCoverage from "../components/market-overview/MarketCoverage.jsx";
import MarketMomentum from "../components/market-overview/MarketMomentum.jsx";
import TopMovers from "../components/market-overview/TopMovers.jsx";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import LoadingScreen from "../components/ui/LoadingScreen.jsx";
import MetricCard from "../components/ui/MetricCard.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import {
  formatCompactUSD,
  formatCount,
  formatPercentage,
  toFiniteNumber,
} from "../utils/formatters.js";

const GlobalHistoryChart = lazy(
  () => import("../components/charts/GlobalHistoryChart.jsx"),
);
const MarketDominanceChart = lazy(
  () => import("../components/charts/MarketDominanceChart.jsx"),
);

function changeTone(value) {
  const number = toFiniteNumber(value);
  if (number === null || number === 0) {
    return undefined;
  }
  return number > 0 ? "positive" : "negative";
}

function ChartLoading({ label }) {
  return (
    <section aria-label={label} className="overview-card chart-loading-card">
      <LoadingScreen label={`Loading ${label.toLowerCase()}…`} />
    </section>
  );
}

export default function MarketOverview() {
  const { data } = useDashboard();
  const marketOverview = data.market_overview;
  const globalMetrics = marketOverview?.global_metrics;
  const marketAnalytics = data.market_analytics;

  return (
    <div className="page-stack market-overview-page">
      <div className="page-intro">
        <div>
          <p className="page-kicker">OVERVIEW</p>
          <h2>Market at a glance</h2>
          <p className="page-description">
            Global market indicators and batch-snapshot context.
          </p>
        </div>
      </div>

      <section aria-label="Global market key indicators" className="market-kpi-grid">
        <MetricCard
          icon={Globe}
          label="Global Market Capitalization"
          value={formatCompactUSD(globalMetrics?.total_market_cap_usd)}
        />
        <MetricCard
          icon={ArrowLeftRight}
          label="24h Trading Volume"
          value={formatCompactUSD(globalMetrics?.total_volume_usd)}
        />
        <MetricCard
          icon={Bitcoin}
          label="Bitcoin Dominance"
          value={formatPercentage(globalMetrics?.btc_dominance, {
            showSign: false,
          })}
        />
        <MetricCard
          icon={CircleDollarSign}
          label="Ethereum Dominance"
          value={formatPercentage(globalMetrics?.eth_dominance, {
            showSign: false,
          })}
        />
        <MetricCard
          icon={Coins}
          label="Active Cryptocurrencies"
          value={formatCount(globalMetrics?.active_cryptocurrencies)}
        />
        <MetricCard
          icon={Activity}
          label="24h Market Cap Change"
          value={formatPercentage(
            globalMetrics?.market_cap_change_percentage_24h_usd,
          )}
          valueTone={changeTone(
            globalMetrics?.market_cap_change_percentage_24h_usd,
          )}
        />
      </section>

      <div className="market-primary-grid">
        <Suspense fallback={<ChartLoading label="global market history" />}>
          <GlobalHistoryChart history={marketOverview?.global_history} />
        </Suspense>
        <Suspense fallback={<ChartLoading label="market dominance" />}>
          <MarketDominanceChart metrics={globalMetrics} />
        </Suspense>
      </div>

      <div className="market-secondary-grid">
        <MarketMomentum distribution={marketOverview?.momentum_distribution} />
        <MarketCoverage
          categories={data.category_intelligence}
          exchanges={data.exchange_intelligence}
          marketOverview={marketOverview}
        />
      </div>

      <TopMovers
        gainers={marketAnalytics?.top_gainers}
        losers={marketAnalytics?.top_losers}
      />

      <BatchAttribution />
    </div>
  );
}
