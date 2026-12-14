import { Suspense, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import { useDashboard } from "../../hooks/useDashboard.js";
import ErrorScreen from "../ui/ErrorScreen.jsx";
import LoadingScreen from "../ui/LoadingScreen.jsx";
import Header from "./Header.jsx";
import Sidebar from "./Sidebar.jsx";

const pageTitles = {
  "/": "Market Overview",
  "/markets": "Coin Explorer",
  "/analytics": "Market Analytics",
  "/categories": "Category Intelligence",
  "/exchanges": "Exchange Intelligence",
  "/trending": "Trending Coins",
  "/pipeline": "Pipeline Monitoring",
};

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const {
    data,
    loading,
    refreshing,
    checking,
    error,
    lastUpdated,
    lastFetchedAt,
    autoRefresh,
    refreshIntervalMs,
    setAutoRefresh,
    setRefreshIntervalMs,
    nextCheckAt,
    notification,
    refresh,
  } = useDashboard();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onCollapse={() => setCollapsed((value) => !value)}
      />
      <div className="app-main">
        <Header
          error={error}
          hasData={data !== null}
          lastFetchedAt={lastFetchedAt}
          lastUpdated={lastUpdated}
          loading={loading}
          checking={checking}
          autoRefresh={autoRefresh}
          refreshIntervalMs={refreshIntervalMs}
          onAutoRefreshChange={setAutoRefresh}
          onRefreshIntervalChange={setRefreshIntervalMs}
          nextCheckAt={nextCheckAt}
          onMenuClick={() => setMobileOpen(true)}
          onRefresh={refresh}
          refreshing={refreshing}
          title={pageTitles[location.pathname] ?? "Market Intelligence"}
        />
        {notification && (
          <div className="snapshot-notification" role="status">
            {notification}
          </div>
        )}
        <main className="page-content">
          {data && error && (
            <div className="dashboard-alert" role="status">
              <AlertTriangle aria-hidden="true" size={16} />
              <span>
                Refresh failed. Showing the last successfully loaded data. {error}
              </span>
            </div>
          )}
          {loading && !data ? (
            <LoadingScreen label="Loading dashboard data…" />
          ) : !data && error ? (
            <ErrorScreen
              message={error}
              onRetry={refresh}
              title="Dashboard data unavailable"
            />
          ) : data ? (
            <Suspense
              fallback={
                <LoadingScreen
                  label={`Loading ${pageTitles[location.pathname] ?? "dashboard"}…`}
                />
              }
            >
              <Outlet />
            </Suspense>
          ) : (
            <LoadingScreen label="Loading dashboard data…" />
          )}
        </main>
      </div>
    </div>
  );
}
