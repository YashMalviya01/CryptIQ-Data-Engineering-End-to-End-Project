const unavailable = "Unavailable";

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function toFiniteNumber(value) {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "") ||
    (typeof value !== "number" && typeof value !== "string")
  ) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function formatUSD(value) {
  const number = toFiniteNumber(value);
  return number === null ? unavailable : currencyFormatter.format(number);
}

export function formatCompactUSD(value) {
  const number = toFiniteNumber(value);
  if (number === null) {
    return unavailable;
  }

  const magnitude = Math.abs(number);
  const units = [
    { threshold: 1e12, suffix: "T" },
    { threshold: 1e9, suffix: "B" },
    { threshold: 1e6, suffix: "M" },
    { threshold: 1e3, suffix: "K" },
  ];
  const unit = units.find(({ threshold }) => magnitude >= threshold);

  if (!unit) {
    return currencyFormatter.format(number);
  }

  return `${new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(number / unit.threshold)}${unit.suffix}`;
}

export function formatCryptoPrice(value) {
  const number = toFiniteNumber(value);
  if (number === null) {
    return unavailable;
  }

  const magnitude = Math.abs(number);
  const maximumFractionDigits =
    magnitude >= 1
      ? 2
      : magnitude >= 0.01
        ? 4
        : magnitude === 0
          ? 2
          : Math.min(12, Math.max(6, Math.ceil(-Math.log10(magnitude)) + 2));

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(number);
}

export function formatPercentage(
  value,
  { showSign = true, maximumFractionDigits = 2, minimumFractionDigits = 2 } = {},
) {
  const number = toFiniteNumber(value);
  if (number === null) {
    return unavailable;
  }

  const sign = number < 0 ? "−" : number > 0 && showSign ? "+" : "";
  const formatted = new Intl.NumberFormat(undefined, {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(Math.abs(number));

  return `${sign}${formatted}%`;
}

export function formatCount(value) {
  const number = toFiniteNumber(value);
  if (number === null) {
    return unavailable;
  }

  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 0,
  }).format(number);
}

export function formatQuantity(value) {
  const number = toFiniteNumber(value);
  if (number === null) {
    return unavailable;
  }

  return new Intl.NumberFormat(undefined, {
    maximumSignificantDigits: 8,
  }).format(number);
}

export function formatBTC(value) {
  const number = toFiniteNumber(value);
  return number === null ? unavailable : `${formatQuantity(number)} BTC`;
}

export function formatElapsedTime(value, now = Date.now()) {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    (typeof value === "string" && !value.trim())
  ) {
    return unavailable;
  }

  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) {
    return unavailable;
  }

  const elapsedMilliseconds = now - timestamp;
  if (elapsedMilliseconds < 0) {
    return "Future timestamp";
  }

  const elapsedMinutes = Math.floor(elapsedMilliseconds / 60_000);
  if (elapsedMinutes < 1) {
    return "Less than a minute ago";
  }
  if (elapsedMinutes < 60) {
    return `${elapsedMinutes} min ago`;
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) {
    return `${elapsedHours} hr ago`;
  }

  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays < 30) {
    return `${elapsedDays} day${elapsedDays === 1 ? "" : "s"} ago`;
  }

  const elapsedMonths = Math.floor(elapsedDays / 30);
  if (elapsedMonths < 12) {
    return `${elapsedMonths} mo ago`;
  }

  const elapsedYears = Math.floor(elapsedDays / 365);
  return `${elapsedYears} yr${elapsedYears === 1 ? "" : "s"} ago`;
}
