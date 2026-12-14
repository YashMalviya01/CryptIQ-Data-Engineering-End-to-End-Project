import { Suspense, useMemo } from "react";
import { Blocks, Globe2, Landmark, ShieldCheck } from "lucide-react";
import ChartLoadingFallback from "../components/charts/ChartLoadingFallback.jsx";
import {
  LazyDistributionBarChart as DistributionBarChart,
  LazyHorizontalBarChart as HorizontalBarChart,
} from "../components/charts/lazyCharts.jsx";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import EntityIdentity from "../components/ui/EntityIdentity.jsx";
import MetricCard from "../components/ui/MetricCard.jsx";
import SearchableDataTable from "../components/ui/SearchableDataTable.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import {
  formatBTC,
  formatCount,
  formatQuantity,
  toFiniteNumber,
} from "../utils/formatters.js";
import { getSafeHttpUrl } from "../utils/safeUrl.js";

const unknownCountryValues = new Set([
  "",
  "unknown",
  "n/a",
  "na",
  "none",
  "null",
  "unspecified",
  "not available",
  "-",
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function getExchangeName(exchange) {
  return typeof exchange?.exchange_name === "string" &&
    exchange.exchange_name.trim()
    ? exchange.exchange_name
    : "Unavailable";
}

function exchangeChartRows(records, valueField, prefix) {
  return Array.isArray(records)
    ? records
        .filter(isRecord)
        .map((exchange, index) => ({
          key: `${exchange.exchange_id ?? prefix}-${index}`,
          label: getExchangeName(exchange),
          value: toFiniteNumber(exchange[valueField]),
        }))
        .filter((record) => record.value !== null)
    : [];
}

function countryCount(exchanges) {
  const countries = new Set();
  exchanges.forEach((exchange) => {
    if (typeof exchange.country !== "string") {
      return;
    }
    const country = exchange.country.trim();
    if (!unknownCountryValues.has(country.toLocaleLowerCase())) {
      countries.add(country.toLocaleLowerCase());
    }
  });
  return countries.size;
}

function getWebsiteLink(value) {
  const safeUrl = getSafeHttpUrl(value);
  if (!safeUrl) {
    return "Unavailable";
  }
  return (
    <a
      className="external-site-link"
      href={safeUrl}
      rel="noopener noreferrer"
      target="_blank"
    >
      Visit website
    </a>
  );
}

export default function Exchanges() {
  const { data } = useDashboard();
  const intelligence = data.exchange_intelligence;
  const exchanges = useMemo(
    () =>
      Array.isArray(intelligence?.exchanges)
        ? intelligence.exchanges.filter(isRecord)
        : [],
    [intelligence?.exchanges],
  );
  const topByVolume = Array.isArray(intelligence?.top_by_volume_btc)
    ? intelligence.top_by_volume_btc.filter(isRecord)
    : [];
  const topByTrust = Array.isArray(intelligence?.top_by_trust)
    ? intelligence.top_by_trust.filter(isRecord)
    : [];
  const chartRows = useMemo(
    () => ({
      volume: exchangeChartRows(
        intelligence?.top_by_volume_btc,
        "trade_volume_24h_btc",
        "volume",
      ),
      trust: exchangeChartRows(
        intelligence?.top_by_trust,
        "trust_score",
        "trust",
      ),
    }),
    [intelligence],
  );
  const columns = useMemo(
    () => [
      {
        key: "exchange_name",
        label: "Exchange",
        sortValue: (exchange) => exchange.exchange_name,
        render: (_value, exchange) => (
          <EntityIdentity
            className="exchange-identity entity-identity"
            fallbackIcon={Landmark}
            imageUrl={exchange.image_url}
            name={exchange.exchange_name}
          />
        ),
      },
      {
        key: "country",
        label: "Country",
        render: (value) =>
          typeof value === "string" && value.trim() ? value : "Unknown",
      },
      {
        key: "year_established",
        label: "Established",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "exchange_age_years",
        label: "Age",
        sortType: "number",
        align: "right",
        render: (value) => {
          const years = formatCount(value);
          return years === "Unavailable" ? years : `${years} years`;
        },
      },
      {
        key: "trust_score",
        label: "Trust score",
        sortType: "number",
        align: "right",
        render: (value) => formatQuantity(value),
      },
      {
        key: "trust_score_rank",
        label: "Trust rank",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "trust_classification",
        label: "Classification",
        render: (value) =>
          typeof value === "string" && value.trim() ? (
            <span className="classification-badge">{value}</span>
          ) : (
            "Unavailable"
          ),
      },
      {
        key: "trade_volume_24h_btc",
        label: "24h volume (BTC)",
        sortType: "number",
        align: "right",
        render: (value) => formatBTC(value),
      },
      {
        key: "website_url",
        label: "Website",
        sortable: false,
        render: (value) => getWebsiteLink(value),
      },
    ],
    [],
  );

  const topTrustedName = getExchangeName(topByTrust[0]);
  const highestVolumeName = getExchangeName(topByVolume[0]);
  const representedCountryCount = Array.isArray(intelligence?.exchanges)
    ? formatCount(countryCount(exchanges))
    : "Unavailable";

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <p className="page-kicker">VENUES</p>
          <h2>Exchange Intelligence</h2>
          <p className="page-description">
            Compare reported exchange activity and trust classifications. Trust scores
            are not guarantees of exchange safety.
          </p>
        </div>
      </div>

      <div className="exchange-kpi-grid">
        <MetricCard
          icon={Blocks}
          label="Tracked exchanges"
          value={formatCount(intelligence?.total_exchanges)}
        />
        <MetricCard
          icon={ShieldCheck}
          label="Highest-ranked by trust score"
          value={topTrustedName}
          detail={
            topByTrust[0]
              ? `Score ${formatQuantity(topByTrust[0].trust_score)}`
              : "Unavailable"
          }
        />
        <MetricCard
          icon={Landmark}
          label="Highest-volume exchange"
          value={highestVolumeName}
          detail={
            topByVolume[0]
              ? formatBTC(topByVolume[0].trade_volume_24h_btc)
              : "Unavailable"
          }
        />
        <MetricCard
          icon={Globe2}
          label="Represented countries"
          value={representedCountryCount}
        />
      </div>

      <Suspense fallback={<ChartLoadingFallback label="exchange visualizations" />}>
        <section
          aria-label="Exchange intelligence charts"
          className="exchange-chart-grid"
        >
          <HorizontalBarChart
            color="#38BDF8"
            description="24h exchange trading volume, measured in BTC"
            rows={chartRows.volume}
            title="Top exchanges by BTC volume"
            valueFormatter={formatBTC}
          />
          <HorizontalBarChart
            color="#A78BFA"
            description="Reported CoinGecko trust score"
            rows={chartRows.trust}
            title="Top exchanges by trust score"
            valueFormatter={formatQuantity}
          />
          <DistributionBarChart
            color="#34D399"
            description="Exchange counts by country"
            distribution={intelligence?.country_distribution}
            emptyMessage="No supported country distribution is available."
            labelFields={["country", "label", "name"]}
            title="Country distribution"
            valueFields={["count", "exchange_count", "total", "value"]}
          />
          <DistributionBarChart
            color="#818CF8"
            description="Exchange counts by reported trust group"
            distribution={intelligence?.trust_distribution}
            emptyMessage="No supported trust distribution is available."
            labelFields={[
              "trust_classification",
              "trust_score",
              "trust_score_rank",
              "classification",
              "label",
              "name",
            ]}
            title="Trust distribution"
            valueFields={["count", "exchange_count", "total", "value"]}
          />
        </section>
      </Suspense>

      <section aria-label="Exchange directory" className="overview-card table-card">
        <div className="overview-card-heading">
          <div>
            <h3>Exchange directory</h3>
            <p>Trading volume is shown in BTC, not USD.</p>
          </div>
        </div>
        <SearchableDataTable
          caption="Tracked cryptocurrency exchanges"
          columns={columns}
          emptyMessage="No exchanges are available in this snapshot."
          pageSizeOptions={[10, 25, 50]}
          rowKey="exchange_id"
          rows={exchanges}
          searchFields={[
            "exchange_id",
            "exchange_name",
            "country",
            "trust_classification",
          ]}
          searchPlaceholder="Search exchange name, ID, country or classification"
        />
      </section>

      <p className="exchange-data-note">
        Trust scores and classifications are reported data points, not assessments or
        guarantees of safety.
      </p>
      <BatchAttribution />
    </div>
  );
}
