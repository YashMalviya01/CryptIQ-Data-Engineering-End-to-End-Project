import { Boxes, Coins, Database, Landmark } from "lucide-react";
import MetricCard from "../ui/MetricCard.jsx";
import { formatCount, toFiniteNumber } from "../../utils/formatters.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function getCoverageCount(value) {
  const directCount = toFiniteNumber(value);
  if (directCount !== null) {
    return directCount;
  }
  if (Array.isArray(value)) {
    return value.length;
  }
  if (isRecord(value)) {
    const values = Object.values(value);
    if (values.every(isRecord)) {
      return values.length;
    }
  }
  return null;
}

function coverageLabel(value) {
  const count = getCoverageCount(value);
  return count === null ? "Unavailable" : formatCount(count);
}

export default function MarketCoverage({ marketOverview, categories, exchanges }) {
  return (
    <section aria-labelledby="coverage-title" className="overview-card coverage-card">
      <div className="overview-card-heading">
        <div>
          <h3 id="coverage-title">Market coverage</h3>
          <p>Coverage represented in the published snapshot</p>
        </div>
      </div>
      <div className="coverage-grid">
        <MetricCard
          icon={Coins}
          label="Tracked market coins"
          value={coverageLabel(marketOverview?.tracked_market_coins)}
        />
        <MetricCard
          icon={Database}
          label="Known coin metadata"
          value={coverageLabel(marketOverview?.known_coin_metadata)}
        />
        <MetricCard
          icon={Boxes}
          label="Total categories"
          value={formatCount(categories?.total_categories)}
        />
        <MetricCard
          icon={Landmark}
          label="Total exchanges"
          value={formatCount(exchanges?.total_exchanges)}
        />
      </div>
      <p className="coverage-footnote">
        Known coin metadata does not imply that an asset has current market pricing.
      </p>
    </section>
  );
}
