import { lazy } from "react";

export const LazyDistributionBarChart = lazy(
  () => import("./DistributionBarChart.jsx"),
);
export const LazyHistoricalSeriesChart = lazy(
  () => import("./HistoricalSeriesChart.jsx"),
);
export const LazyHorizontalBarChart = lazy(
  () => import("./HorizontalBarChart.jsx"),
);
