import { toFiniteNumber } from "./formatters.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readLabel(record, labelFields) {
  for (const field of labelFields) {
    const value = record[field];
    if (
      (typeof value === "string" && value.trim()) ||
      (typeof value === "number" && Number.isFinite(value))
    ) {
      return String(value);
    }
  }
  return null;
}

function readValue(record, valueFields) {
  for (const field of valueFields) {
    const value = toFiniteNumber(record[field]);
    if (value !== null) {
      return { value, field };
    }
  }

  const entry = Object.entries(record).find(
    ([field, value]) =>
      /count|total|value|volume|share|percentage|frequency/i.test(field) &&
      toFiniteNumber(value) !== null,
  );
  return entry
    ? { value: toFiniteNumber(entry[1]), field: entry[0] }
    : null;
}

function distributionRow(label, value, valueField, key) {
  return {
    key,
    label,
    value,
    valueFormat: /percentage|share|percent/i.test(valueField)
      ? "percentage"
      : "count",
  };
}

export function normalizeDistribution(
  source,
  {
    labelFields = ["label", "name", "classification"],
    valueFields = ["count", "total", "value"],
  } = {},
) {
  if (Array.isArray(source)) {
    return source.flatMap((record, index) => {
      if (!isRecord(record)) {
        return [];
      }
      const label = readLabel(record, labelFields);
      const result = readValue(record, valueFields);
      return label === null || result === null
        ? []
        : [
            distributionRow(
              label,
              result.value,
              result.field,
              `${label}-${index}`,
            ),
          ];
    });
  }

  if (isRecord(source)) {
    return Object.entries(source).flatMap(([label, rawValue]) => {
      const value = toFiniteNumber(rawValue);
      return value === null
        ? []
        : [distributionRow(label, value, "count", label)];
    });
  }

  return [];
}
