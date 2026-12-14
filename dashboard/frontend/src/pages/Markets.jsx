import { useMemo, useState } from "react";
import { Compass } from "lucide-react";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import EntityIdentity from "../components/ui/EntityIdentity.jsx";
import MetricCard from "../components/ui/MetricCard.jsx";
import PerformanceBadge from "../components/ui/PerformanceBadge.jsx";
import SearchableDataTable from "../components/ui/SearchableDataTable.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import {
  formatCompactUSD,
  formatCount,
  formatCryptoPrice,
  formatPercentage,
  formatQuantity,
  toFiniteNumber,
} from "../utils/formatters.js";
import { formatTimestamp } from "../utils/formatTimestamp.js";

const detailFields = [
  { key: "circulating_supply", label: "Circulating supply", format: formatQuantity },
  { key: "total_supply", label: "Total supply", format: formatQuantity },
  { key: "max_supply", label: "Maximum supply", format: formatQuantity },
  {
    key: "fully_diluted_valuation_usd",
    label: "Fully diluted valuation",
    format: formatCompactUSD,
  },
  { key: "high_24h_usd", label: "24h high", format: formatCryptoPrice },
  { key: "low_24h_usd", label: "24h low", format: formatCryptoPrice },
  { key: "ath_usd", label: "All-time high", format: formatCryptoPrice },
  { key: "atl_usd", label: "All-time low", format: formatCryptoPrice },
  {
    key: "ath_change_percentage",
    label: "Change from all-time high",
    format: formatPercentage,
  },
  {
    key: "atl_change_percentage",
    label: "Change from all-time low",
    format: formatPercentage,
  },
  {
    key: "market_turnover_percentage",
    label: "Market turnover",
    format: (value) => formatPercentage(value, { showSign: false }),
  },
  {
    key: "supply_utilization_percentage",
    label: "Supply utilization",
    format: (value) => formatPercentage(value, { showSign: false }),
  },
  {
    key: "last_updated",
    label: "Last updated",
    format: (value) => formatTimestamp(value) ?? "Unavailable",
  },
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function CoinDetails({ coin, onClose }) {
  const fields = detailFields
    .filter(
      ({ key }) =>
        coin[key] !== null && coin[key] !== undefined && coin[key] !== "",
    )
    .map((field) => ({
      ...field,
      value: field.format(coin[field.key]),
    }))
    .filter((field) => field.value !== "Unavailable");
  const coinName =
    typeof coin.coin_name === "string" && coin.coin_name.trim()
      ? coin.coin_name
      : "Unavailable";

  return (
    <section
      aria-labelledby="coin-details-title"
      className="coin-detail-panel"
      id="coin-detail-panel"
    >
      <div className="coin-detail-heading">
        <div>
          <p className="page-kicker">ASSET DETAILS</p>
          <h3 id="coin-details-title">{coinName}</h3>
          <span className="coin-detail-id">
            Coin ID: {coin.coin_id === null || coin.coin_id === undefined
              ? "Unavailable"
              : String(coin.coin_id)}
          </span>
        </div>
        <button
          aria-label="Close coin details"
          className="coin-detail-close"
          onClick={onClose}
          type="button"
        >
          Close
        </button>
      </div>
      {fields.length ? (
        <dl className="coin-detail-grid">
          {fields.map((field) => (
            <div className="coin-detail-item" key={field.key}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="table-inline-empty">
          No additional detail fields are available for this coin.
        </p>
      )}
    </section>
  );
}

export default function Markets() {
  const { data } = useDashboard();
  const explorer = data.coin_explorer;
  const coins = useMemo(
    () => (Array.isArray(explorer?.coins) ? explorer.coins.filter(isRecord) : []),
    [explorer?.coins],
  );
  const [momentum, setMomentum] = useState("");
  const [performance, setPerformance] = useState("");
  const [selectedCoinId, setSelectedCoinId] = useState(null);

  const momentumOptions = useMemo(() => {
    const values = [
      ...new Set(
        coins
          .map((coin) => coin.market_momentum)
          .filter((value) => typeof value === "string" && value.trim()),
      ),
    ].sort((left, right) => left.localeCompare(right));
    return [
      { value: "", label: "All momentum" },
      ...values.map((value) => ({ value, label: value })),
    ];
  }, [coins]);

  const filters = useMemo(
    () => [
      {
        id: "momentum",
        label: "Momentum",
        value: momentum,
        defaultValue: "",
        options: momentumOptions,
        onChange: setMomentum,
        matches: (coin, value) =>
          typeof coin.market_momentum === "string" &&
          coin.market_momentum.toLocaleLowerCase() === value.toLocaleLowerCase(),
      },
      {
        id: "performance",
        label: "24h performance",
        value: performance,
        defaultValue: "",
        options: [
          { value: "", label: "All performance" },
          { value: "positive", label: "Positive" },
          { value: "negative", label: "Negative" },
        ],
        onChange: setPerformance,
        matches: (coin, value) => {
          const change = toFiniteNumber(coin.price_change_percentage_24h);
          return value === "positive"
            ? change !== null && change > 0
            : change !== null && change < 0;
        },
      },
    ],
    [momentum, momentumOptions, performance],
  );

  const selectedCoin = useMemo(
    () => coins.find((coin) => coin.coin_id === selectedCoinId),
    [coins, selectedCoinId],
  );

  const columns = useMemo(
    () => [
      {
        key: "market_cap_rank",
        label: "Rank",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "coin_name",
        label: "Asset",
        sortValue: (coin) => coin.coin_name,
        render: (_value, coin) => (
          <div className="table-asset-cell">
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
            <button
              aria-controls={
                selectedCoinId === coin.coin_id ? "coin-detail-panel" : undefined
              }
              aria-expanded={selectedCoinId === coin.coin_id}
              className="table-inline-button"
              disabled={!coin.coin_id}
              onClick={() =>
                setSelectedCoinId((current) =>
                  current === coin.coin_id ? null : coin.coin_id,
                )
              }
              type="button"
            >
              Details
            </button>
          </div>
        ),
      },
      {
        key: "price_usd",
        label: "Price",
        sortType: "number",
        align: "right",
        render: (value) => formatCryptoPrice(value),
      },
      {
        key: "price_change_percentage_1h",
        label: "1h",
        sortType: "number",
        align: "right",
        render: (value) => <PerformanceBadge value={value} />,
      },
      {
        key: "price_change_percentage_24h",
        label: "24h",
        sortType: "number",
        align: "right",
        render: (value) => <PerformanceBadge value={value} />,
      },
      {
        key: "price_change_percentage_7d",
        label: "7d",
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
        label: "Volume",
        sortType: "number",
        align: "right",
        render: (value) => formatCompactUSD(value),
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
    [selectedCoinId],
  );

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <p className="page-kicker">ASSETS</p>
          <h2>Coin Explorer</h2>
          <p className="page-description">
            Search, compare and inspect tracked cryptocurrency market data.
          </p>
        </div>
      </div>

      <div className="page-kpi-grid">
        <MetricCard
          icon={Compass}
          label="Total tracked coins"
          value={formatCount(explorer?.total_coins)}
        />
      </div>

      <section aria-label="Coin explorer table" className="overview-card explorer-table-card">
        <div className="overview-card-heading">
          <div>
            <h3>Tracked market coins</h3>
            <p>Sort any column, filter by momentum or 24h performance, and inspect details.</p>
          </div>
        </div>
        <SearchableDataTable
          caption="Tracked cryptocurrency market data"
          columns={columns}
          emptyMessage="No coins match the current search and filters."
          filters={filters}
          pageSizeOptions={[10, 25, 50]}
          rowKey="coin_id"
          rows={coins}
          searchFields={["coin_name", "symbol", "coin_id"]}
          searchPlaceholder="Search coin name, symbol or ID"
        />
      </section>

      {selectedCoin && (
        <CoinDetails
          coin={selectedCoin}
          onClose={() => setSelectedCoinId(null)}
        />
      )}

      <BatchAttribution />
    </div>
  );
}
