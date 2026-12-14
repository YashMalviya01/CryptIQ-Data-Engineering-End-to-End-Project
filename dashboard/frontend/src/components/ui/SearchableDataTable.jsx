import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import DataTable from "./DataTable.jsx";
import { toFiniteNumber } from "../../utils/formatters.js";

function getValue(row, field) {
  if (typeof field === "function") {
    return field(row);
  }
  return String(field)
    .split(".")
    .reduce((value, key) => value?.[key], row);
}

function getSortValue(row, column) {
  return column.sortValue
    ? column.sortValue(row)
    : row[column.sortKey ?? column.key];
}

function isMissingSortValue(value, column) {
  if (column.sortType === "number") {
    return toFiniteNumber(value) === null;
  }
  if (column.sortType === "date") {
    return !value || !Number.isFinite(new Date(value).getTime());
  }
  return value === null || value === undefined || value === "";
}

function compareValues(left, right, column) {
  const leftValue = getSortValue(left, column);
  const rightValue = getSortValue(right, column);

  if (column.sortType === "number") {
    const leftNumber = toFiniteNumber(leftValue);
    const rightNumber = toFiniteNumber(rightValue);
    if (leftNumber === null || rightNumber === null) {
      return leftNumber === rightNumber ? 0 : leftNumber === null ? 1 : -1;
    }
    return leftNumber - rightNumber;
  }

  if (column.sortType === "date") {
    const leftTime = leftValue ? new Date(leftValue).getTime() : Number.NaN;
    const rightTime = rightValue ? new Date(rightValue).getTime() : Number.NaN;
    const leftValid = Number.isFinite(leftTime);
    const rightValid = Number.isFinite(rightTime);
    if (!leftValid || !rightValid) {
      return leftValid === rightValid ? 0 : leftValid ? -1 : 1;
    }
    return leftTime - rightTime;
  }

  if (leftValue === null || leftValue === undefined || leftValue === "") {
    return rightValue === null || rightValue === undefined || rightValue === ""
      ? 0
      : 1;
  }
  if (rightValue === null || rightValue === undefined || rightValue === "") {
    return -1;
  }
  if (typeof leftValue === "number" && typeof rightValue === "number") {
    return leftValue - rightValue;
  }
  return String(leftValue).localeCompare(String(rightValue), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function isUnfiltered(value) {
  return value === null || value === undefined || value === "";
}

export default function SearchableDataTable({
  rows,
  columns,
  rowKey = "id",
  searchFields = [],
  searchPlaceholder = "Search",
  filters = [],
  pageSizeOptions = [10, 25, 50],
  initialPageSize = 10,
  emptyMessage = "No matching records were found.",
  caption,
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const safeRows = Array.isArray(rows) ? rows : [];
  const filterSignature = filters
    .map((filter) => `${filter.id}:${String(filter.value ?? "")}`)
    .join("|");

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = safeRows.filter((row) => {
      const matchesSearch =
        !normalizedQuery ||
        searchFields.some((field) => {
          const value = getValue(row, field);
          return (
            value !== null &&
            value !== undefined &&
            String(value).toLocaleLowerCase().includes(normalizedQuery)
          );
        });
      if (!matchesSearch) {
        return false;
      }

      return filters.every((filter) => {
        if (isUnfiltered(filter.value)) {
          return true;
        }
        return filter.matches
          ? filter.matches(row, filter.value)
          : String(getValue(row, filter.field)) === String(filter.value);
      });
    });

    if (!sort) {
      return filtered;
    }
    const column = columns.find((candidate) => candidate.key === sort.key);
    if (!column) {
      return filtered;
    }

    return filtered
      .map((row, index) => ({ row, index }))
      .sort((left, right) => {
        const leftValue = getSortValue(left.row, column);
        const rightValue = getSortValue(right.row, column);
        const leftMissing = isMissingSortValue(leftValue, column);
        const rightMissing = isMissingSortValue(rightValue, column);
        if (leftMissing !== rightMissing) {
          return leftMissing ? 1 : -1;
        }
        const comparison = compareValues(left.row, right.row, column);
        if (comparison === 0) {
          return left.index - right.index;
        }
        return sort.direction === "asc" ? comparison : -comparison;
      })
      .map(({ row }) => row);
  }, [columns, filters, query, safeRows, searchFields, sort]);

  useEffect(() => {
    setPage(0);
  }, [filterSignature, query]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleRows = filteredRows.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  const startRecord = filteredRows.length ? currentPage * pageSize + 1 : 0;
  const endRecord = Math.min((currentPage + 1) * pageSize, filteredRows.length);

  function toggleSort(column) {
    setSort((current) => ({
      key: column.key,
      direction:
        current?.key === column.key && current.direction === "asc" ? "desc" : "asc",
    }));
  }

  function resetFilters() {
    setQuery("");
    setPage(0);
    filters.forEach((filter) => {
      const defaultValue =
        filter.defaultValue ?? filter.options?.[0]?.value ?? "";
      filter.onChange?.(defaultValue);
    });
  }

  const tableColumns = columns.map((column) => {
    const activeSort = sort?.key === column.key;
    const SortIcon = !activeSort
      ? ArrowDownUp
      : sort.direction === "asc"
        ? ArrowUp
        : ArrowDown;

    return {
      ...column,
      ariaSort: activeSort
        ? sort.direction === "asc"
          ? "ascending"
          : "descending"
        : "none",
      header: column.sortable === false ? (
        column.label
      ) : (
        <button
          aria-label={`Sort by ${column.label}${activeSort ? `, currently ${sort.direction === "asc" ? "ascending" : "descending"}` : ""}`}
          className="table-sort-button"
          onClick={() => toggleSort(column)}
          type="button"
        >
          <span>{column.label}</span>
          <SortIcon aria-hidden="true" size={13} />
        </button>
      ),
    };
  });

  return (
    <div className="searchable-table">
      <div className="table-toolbar">
        <label className="table-search">
          <Search aria-hidden="true" size={16} />
          <span className="sr-only">Search table</span>
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            type="search"
            value={query}
          />
        </label>
        <div className="table-filter-controls">
          {filters.map((filter) => (
            <label className="table-filter" key={filter.id}>
              <span>{filter.label}</span>
              <select
                onChange={(event) => filter.onChange?.(event.target.value)}
                value={String(filter.value ?? filter.defaultValue ?? "")}
              >
                {filter.options?.map((option) => (
                  <option key={String(option.value)} value={String(option.value)}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {(searchFields.length > 0 || filters.length > 0) && (
            <button
              className="table-reset-button"
              onClick={resetFilters}
              type="button"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      <DataTable
        caption={caption}
        columns={tableColumns}
        emptyMessage={emptyMessage}
        rowKey={rowKey}
        rows={visibleRows}
      />

      <div className="table-pagination">
        <p aria-live="polite">
          Showing <strong>{startRecord}–{endRecord}</strong> of{" "}
          <strong>{filteredRows.length}</strong> filtered results
        </p>
        <div className="table-pagination-controls">
          <label className="page-size-select">
            <span>Rows</span>
            <select
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(0);
              }}
              value={pageSize}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <span className="pagination-page">
            {currentPage + 1} / {pageCount}
          </span>
          <button
            aria-label="Previous page"
            className="icon-button pagination-button"
            disabled={currentPage === 0}
            onClick={() => setPage((value) => Math.max(0, value - 1))}
            type="button"
          >
            <ChevronLeft aria-hidden="true" size={16} />
          </button>
          <button
            aria-label="Next page"
            className="icon-button pagination-button"
            disabled={currentPage >= pageCount - 1}
            onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
            type="button"
          >
            <ChevronRight aria-hidden="true" size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
