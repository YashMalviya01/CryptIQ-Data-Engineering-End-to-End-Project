export default function DataTable({
  columns = [],
  rows = [],
  rowKey = "id",
  emptyMessage = "No rows to display.",
  caption,
}) {
  return (
    <div className="data-table-wrap">
      <table className="data-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                aria-sort={column.ariaSort ?? "none"}
                className={column.align === "right" ? "text-right" : undefined}
                key={column.key}
                scope="col"
              >
                {column.header ?? column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, index) => (
              <tr
                key={
                  typeof rowKey === "function"
                    ? rowKey(row, index)
                    : row[rowKey] ?? index
                }
              >
                {columns.map((column) => (
                  <td
                    className={column.align === "right" ? "text-right" : undefined}
                    key={column.key}
                  >
                    {column.render
                      ? column.render(row[column.key], row)
                      : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="data-table-empty" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
