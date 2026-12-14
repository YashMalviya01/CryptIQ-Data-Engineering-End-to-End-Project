const REQUIRED_SECTIONS = [
  "metadata",
  "market_overview",
  "coin_explorer",
  "market_analytics",
  "category_intelligence",
  "exchange_intelligence",
  "trending_coins",
  "pipeline_monitoring",
];

function isObjectSection(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export async function fetchDashboardData({ signal } = {}) {
  let response;

  try {
    response = await fetch("/api/dashboard", {
      method: "GET",
      headers: { Accept: "application/json" },
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw error;
    }
    throw new Error("Unable to reach the dashboard API. Please try again.");
  }

  if (response.status !== 200) {
    if (response.status === 503) {
      throw new Error("Dashboard data is temporarily unavailable. Please try again.");
    }
    throw new Error(
      `The dashboard API returned HTTP ${response.status}. Please try again.`,
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    if (error?.name === "AbortError") {
      throw error;
    }
    throw new Error("The dashboard API returned an unreadable response.");
  }

  if (
    !isObjectSection(payload) ||
    REQUIRED_SECTIONS.some((section) => !isObjectSection(payload[section]))
  ) {
    throw new Error(
      "The dashboard response is missing required data. Please try again later.",
    );
  }

  return payload;
}
