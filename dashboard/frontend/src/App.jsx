import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./components/layout/DashboardLayout.jsx";

const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const Categories = lazy(() => import("./pages/Categories.jsx"));
const Exchanges = lazy(() => import("./pages/Exchanges.jsx"));
const MarketOverview = lazy(() => import("./pages/MarketOverview.jsx"));
const Markets = lazy(() => import("./pages/Markets.jsx"));
const Pipeline = lazy(() => import("./pages/Pipeline.jsx"));
const Trending = lazy(() => import("./pages/Trending.jsx"));

export default function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<MarketOverview />} />
        <Route path="markets" element={<Markets />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="categories" element={<Categories />} />
        <Route path="exchanges" element={<Exchanges />} />
        <Route path="trending" element={<Trending />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
