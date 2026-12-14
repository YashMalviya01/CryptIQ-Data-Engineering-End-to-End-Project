import { useEffect, useState } from "react";
import { Menu, RefreshCw } from "lucide-react";
import { REFRESH_INTERVAL_OPTIONS } from "../../context/DashboardContext.jsx";
import { formatElapsedTime } from "../../utils/formatters.js";
import { formatTimestamp } from "../../utils/formatTimestamp.js";

function formatCountdown(target, now) {
  if (!Number.isFinite(target)) {
    return null;
  }

  const totalSeconds = Math.max(0, Math.ceil((target - now) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function Header({
  title,
  onMenuClick,
  onRefresh,
  onAutoRefreshChange,
  onRefreshIntervalChange,
  loading,
  refreshing,
  checking,
  error,
  hasData,
  lastUpdated,
  lastFetchedAt,
  autoRefresh,
  refreshIntervalMs,
  nextCheckAt,
}) {
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const connectionLabel = refreshing
    ? "Refreshing"
    : checking
      ? "Checking for updates"
      : loading && !hasData
        ? "Connecting"
        : error
          ? hasData
            ? "API check failed"
            : "API unavailable"
          : hasData
            ? "API available"
            : "API unavailable";
  const connectionState =
    refreshing || checking || (loading && !hasData)
      ? "pending"
      : error
        ? hasData
          ? "stale"
          : "error"
        : hasData
          ? "available"
          : "error";
  const sourceTimestamp = formatTimestamp(lastUpdated);
  const checkedTimestamp = formatTimestamp(lastFetchedAt);
  const countdown = formatCountdown(nextCheckAt, clock);

  return (
    <header className="app-header">
      <div className="header-heading">
        <button
          aria-label="Open navigation"
          className="icon-button header-menu-button"
          onClick={onMenuClick}
          type="button"
        >
          <Menu size={20} />
        </button>
        <div>
          <p className="header-eyebrow">MARKET INTELLIGENCE</p>
          <h1 className="header-title">{title}</h1>
        </div>
      </div>
      <div className="header-tools">
        <div
          aria-live="polite"
          className={`api-status api-status--${connectionState}`}
          title={error ?? undefined}
        >
          <span aria-hidden="true" className="api-status-dot" />
          <span>{connectionLabel}</span>
        </div>

        <div className="source-freshness">
          <div className="source-freshness-item">
            <span>Source snapshot</span>
            <strong title={lastUpdated ?? undefined}>
              {sourceTimestamp ?? "Unavailable"}
            </strong>
            <small>
              {lastUpdated
                ? `Extracted ${formatElapsedTime(lastUpdated, clock)}`
                : "Extraction time unavailable"}
            </small>
          </div>
          <div className="source-freshness-item">
            <span>Last successful API check</span>
            <strong title={lastFetchedAt ?? undefined}>
              {checkedTimestamp ?? "Unavailable"}
            </strong>
          </div>
        </div>

        <div className="refresh-settings">
          <label className="auto-refresh-toggle">
            <input
              checked={autoRefresh}
              onChange={(event) => onAutoRefreshChange(event.target.checked)}
              type="checkbox"
            />
            <span>Auto refresh</span>
          </label>
          <select
            aria-label="Automatic refresh interval"
            className="refresh-interval-select"
            onChange={(event) =>
              onRefreshIntervalChange(Number(event.target.value))
            }
            value={refreshIntervalMs}
          >
            {REFRESH_INTERVAL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span aria-live="polite" className="refresh-countdown">
            {!autoRefresh
              ? "Paused"
              : refreshing
                ? "Refreshing now"
                : checking
                ? "Checking now"
                : countdown
                  ? `Next check ${countdown}`
                  : "Scheduling"}
          </span>
        </div>

        <button
          aria-busy={refreshing || checking}
          aria-label={
            refreshing
              ? "Refreshing dashboard data"
              : checking
                ? "Checking for dashboard updates"
                : "Refresh dashboard data"
          }
          className="refresh-button"
          disabled={loading || refreshing || checking}
          onClick={onRefresh}
          type="button"
        >
          <RefreshCw
            aria-hidden="true"
            className={refreshing || checking ? "refresh-icon--spinning" : undefined}
            size={15}
          />
          <span>
            {refreshing ? "Refreshing" : checking ? "Checking" : "Refresh"}
          </span>
        </button>
      </div>
    </header>
  );
}
