import DataTable from "../ui/DataTable.jsx";
import EntityIdentity from "../ui/EntityIdentity.jsx";
import PerformanceBadge from "../ui/PerformanceBadge.jsx";
import { formatCryptoPrice } from "../../utils/formatters.js";

const topRecordsLimit = 5;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function CoinIdentity({ coin }) {
  return (
    <EntityIdentity
      className="coin-identity"
      imageUrl={coin.image_url}
      name={coin.coin_name}
      secondary={
        typeof coin.symbol === "string" ? coin.symbol.toUpperCase() : undefined
      }
      secondaryFallback="Symbol unavailable"
    />
  );
}

const columns = [
  {
    key: "asset",
    label: "Asset",
    render: (_value, coin) => (
      <CoinIdentity
        coin={coin}
        key={`${coin.coin_name ?? ""}-${coin.image_url ?? ""}`}
      />
    ),
  },
  {
    key: "price_usd",
    label: "Price",
    align: "right",
    render: (value) => formatCryptoPrice(value),
  },
  {
    key: "price_change_percentage_24h",
    label: "24h",
    align: "right",
    render: (value) => <PerformanceBadge value={value} />,
  },
];

function MoverPanel({ title, description, records, emptyMessage }) {
  const rows = Array.isArray(records)
    ? records.filter(isRecord).slice(0, topRecordsLimit)
    : [];

  return (
    <section aria-label={title} className="overview-card mover-panel">
      <div className="overview-card-heading">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
      <DataTable
        caption={title}
        columns={columns}
        emptyMessage={emptyMessage}
        rows={rows}
      />
    </section>
  );
}

export default function TopMovers({ gainers, losers }) {
  return (
    <div className="movers-grid">
      <MoverPanel
        description="Top reported positive 24h changes"
        emptyMessage="No gainers were reported in this snapshot."
        records={gainers}
        title="Top gainers"
      />
      <MoverPanel
        description="Top reported negative 24h changes"
        emptyMessage="No losers were reported in this snapshot."
        records={losers}
        title="Top losers"
      />
    </div>
  );
}
