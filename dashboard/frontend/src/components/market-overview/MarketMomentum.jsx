import EmptyState from "../ui/EmptyState.jsx";
import { formatCount, formatPercentage, toFiniteNumber } from "../../utils/formatters.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export default function MarketMomentum({ distribution }) {
  const records = Array.isArray(distribution)
    ? distribution
        .filter(isRecord)
        .map((record) => ({
          label:
            typeof record.momentum === "string" && record.momentum.trim()
              ? record.momentum
              : null,
          count: toFiniteNumber(record.count),
        }))
        .filter((record) => record.label && record.count !== null && record.count >= 0)
    : [];
  const total = records.reduce((sum, record) => sum + record.count, 0);
  const hasValidTotal = Number.isFinite(total) && total > 0;

  return (
    <section aria-labelledby="momentum-title" className="overview-card momentum-card">
      <div className="overview-card-heading">
        <div>
          <h3 id="momentum-title">Market momentum</h3>
          <p>Distribution of tracked market coins</p>
        </div>
      </div>

      {records.length ? (
        <ul className="momentum-list">
          {records.map((record, index) => {
            const percentage = hasValidTotal
              ? (record.count / total) * 100
              : null;

            return (
              <li className="momentum-row" key={`${record.label}-${index}`}>
                <div className="momentum-row-heading">
                  <span>{record.label}</span>
                  <span className="momentum-row-stats">
                    <strong>{formatCount(record.count)}</strong>
                    <small>
                      {percentage === null
                        ? "Share unavailable"
                        : formatPercentage(percentage, {
                            showSign: false,
                            maximumFractionDigits: 1,
                            minimumFractionDigits: 1,
                          })}
                    </small>
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="momentum-track"
                >
                  <span
                    className="momentum-fill"
                    style={{ width: `${percentage ?? 0}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="chart-empty-state chart-empty-state--compact">
          <EmptyState
            description="No valid momentum classifications are available in this snapshot."
            title="Momentum distribution unavailable"
          />
        </div>
      )}
      <p className="momentum-footnote">
        Percentages are calculated from the classifications returned for tracked market coins only.
      </p>
    </section>
  );
}
