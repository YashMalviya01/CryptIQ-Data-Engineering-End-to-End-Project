import { Suspense, useMemo } from "react";
import {
  Activity,
  Boxes,
  Database,
  Layers3,
  TableProperties,
} from "lucide-react";
import ChartLoadingFallback from "../components/charts/ChartLoadingFallback.jsx";
import { LazyHorizontalBarChart as HorizontalBarChart } from "../components/charts/lazyCharts.jsx";
import BatchAttribution from "../components/layout/BatchAttribution.jsx";
import MetricCard from "../components/ui/MetricCard.jsx";
import SearchableDataTable from "../components/ui/SearchableDataTable.jsx";
import { useDashboard } from "../hooks/useDashboard.js";
import { formatCount, formatElapsedTime } from "../utils/formatters.js";
import { formatTimestamp } from "../utils/formatTimestamp.js";

const architectureStages = [
  "CoinGecko API",
  "AWS Lambda",
  "Amazon S3 Raw",
  "Databricks Bronze",
  "Databricks Silver",
  "dbt Gold",
  "Python DataFusion",
  "S3 Serving",
  "Vercel API",
  "CRYPTIQ",
];

const metadataFields = [
  "project",
  "schema_version",
  "data_source",
  "storage",
  "format",
  "reader_engine",
  "currency",
  "refresh_mode",
  "extracted_at",
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function displayMetadata(value) {
  if (value === null || value === undefined || value === "") {
    return "Unavailable";
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "True" : "False";
  }
  return "Unavailable";
}

function getTableRows(value) {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function ExtractionStatusCard({ status }) {
  return (
    <article className="metric-card">
      <div className="metric-card-heading">
        <span className="metric-card-label">Dashboard extraction status</span>
        <span className="metric-card-icon">
          <Activity aria-hidden="true" size={17} />
        </span>
      </div>
      <div className="metric-card-value extraction-status-value">
        {displayMetadata(status)}
      </div>
      <div className="metric-card-footer">
        <span className="metric-card-detail">API snapshot field</span>
      </div>
    </article>
  );
}

export default function Pipeline() {
  const { data } = useDashboard();
  const pipeline = data.pipeline_monitoring;
  const metadata = data.metadata;
  const tableStatistics = useMemo(
    () => getTableRows(pipeline?.table_statistics),
    [pipeline?.table_statistics],
  );
  const freshness = useMemo(
    () =>
      getTableRows(pipeline?.dataset_freshness).map((row) => {
      const hasTimestamp =
        row.latest_ingestion !== null &&
        row.latest_ingestion !== undefined &&
        row.latest_ingestion !== "";
      const timestamp = hasTimestamp
        ? new Date(row.latest_ingestion).getTime()
        : Number.NaN;
        return {
          ...row,
          __elapsedMilliseconds: Number.isFinite(timestamp)
            ? Date.now() - timestamp
            : null,
        };
      }),
    [pipeline?.dataset_freshness],
  );
  const tableChartRows = useMemo(
    () =>
      tableStatistics
        .map((table, index) => ({
          key: `${table.table_name ?? "table"}-${index}`,
          label:
            typeof table.table_name === "string" && table.table_name.trim()
              ? table.table_name
              : "Unavailable",
          value: table.record_count,
        }))
        .filter((table) => table.value !== null && table.value !== undefined),
    [tableStatistics],
  );

  const statisticsColumns = useMemo(
    () => [
      { key: "table_name", label: "Gold table" },
      {
        key: "table_type",
        label: "Table type",
        render: (value) => displayMetadata(value),
      },
      {
        key: "record_count",
        label: "Records",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "column_count",
        label: "Columns",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "read_status",
        label: "Read status",
        render: (value) =>
          typeof value === "string" && value.trim() ? (
            <span className="classification-badge classification-badge--quiet">
              {value}
            </span>
          ) : (
            "Unavailable"
          ),
      },
    ],
    [],
  );

  const freshnessColumns = useMemo(
    () => [
      { key: "table_name", label: "Dataset" },
      {
        key: "latest_ingestion",
        label: "Latest ingestion",
        sortType: "date",
        render: (value) => formatTimestamp(value) ?? "Unavailable",
      },
      {
        key: "latest_snapshot_records",
        label: "Latest snapshot records",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "historical_snapshots",
        label: "Historical snapshots",
        sortType: "number",
        align: "right",
        render: (value) => formatCount(value),
      },
      {
        key: "elapsed",
        label: "Elapsed",
        sortType: "number",
        sortKey: "__elapsedMilliseconds",
        render: (_value, row) => formatElapsedTime(row.latest_ingestion),
      },
    ],
    [],
  );

  return (
    <div className="page-stack">
      <div className="page-intro">
        <div>
          <p className="page-kicker">DATA OPERATIONS</p>
          <h2>Pipeline Monitoring</h2>
          <p className="page-description">
            Snapshot-level extraction, table statistics and dataset freshness.
          </p>
        </div>
      </div>

      <div className="pipeline-kpi-grid">
        <MetricCard
          icon={Database}
          label="Total tables"
          value={formatCount(pipeline?.total_tables)}
        />
        <MetricCard
          icon={Boxes}
          label="Dimension tables"
          value={formatCount(pipeline?.dimension_tables)}
        />
        <MetricCard
          icon={Layers3}
          label="Fact tables"
          value={formatCount(pipeline?.fact_tables)}
        />
        <MetricCard
          icon={TableProperties}
          label="Total records"
          value={formatCount(pipeline?.total_records)}
        />
        <ExtractionStatusCard status={pipeline?.extraction_status} />
      </div>

      <section aria-labelledby="architecture-title" className="overview-card architecture-card">
        <div className="overview-card-heading">
          <div>
            <h3 id="architecture-title">Pipeline architecture</h3>
            <p>System flow description; this diagram does not report operational health.</p>
          </div>
        </div>
        <div aria-label="Data platform flow" className="architecture-scroll">
          <ol className="architecture-flow">
            {architectureStages.map((stage, index) => (
              <li className="architecture-stage" key={stage}>
                <span className="architecture-stage-index">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <strong>{stage}</strong>
              </li>
            ))}
          </ol>
        </div>
        <div className="orchestration-band">
          <span>Apache Airflow</span>
          <p>Orchestration layer for the ingestion and transformation pipeline.</p>
        </div>
      </section>

      <div className="pipeline-statistics-grid">
        <Suspense fallback={<ChartLoadingFallback label="Gold table chart" />}>
          <HorizontalBarChart
            color="#818CF8"
            description="Records reported per Gold table"
            maximumRows={Math.max(tableChartRows.length, 1)}
            rows={tableChartRows}
            title="Gold table records"
            valueFormatter={formatCount}
          />
        </Suspense>
        <section aria-label="Gold table statistics" className="overview-card table-card">
          <div className="overview-card-heading">
            <div>
              <h3>Gold table statistics</h3>
              <p>Table counts and read status from the dashboard payload.</p>
            </div>
          </div>
          <SearchableDataTable
            caption="Gold table statistics"
            columns={statisticsColumns}
            emptyMessage="No Gold table statistics are available."
            pageSizeOptions={[10, 25, 50]}
            rowKey="table_name"
            rows={tableStatistics}
            searchFields={["table_name", "table_type", "read_status"]}
            searchPlaceholder="Search Gold tables"
          />
        </section>
      </div>

      <section aria-label="Dataset freshness" className="overview-card table-card">
        <div className="overview-card-heading">
          <div>
            <h3>Dataset freshness</h3>
            <p>Elapsed time is calculated from each reported ingestion timestamp.</p>
          </div>
        </div>
        <SearchableDataTable
          caption="Dataset freshness from the dashboard snapshot"
          columns={freshnessColumns}
          emptyMessage="No dataset freshness records are available."
          pageSizeOptions={[10, 25, 50]}
          rowKey="table_name"
          rows={freshness}
          searchFields={["table_name", "latest_ingestion"]}
          searchPlaceholder="Search datasets"
        />
      </section>

      <section aria-labelledby="pipeline-metadata-title" className="overview-card">
        <div className="overview-card-heading">
          <div>
            <h3 id="pipeline-metadata-title">Snapshot metadata</h3>
            <p>Metadata returned with this dashboard extraction.</p>
          </div>
        </div>
        <dl className="pipeline-metadata-grid">
          {metadataFields.map((field) => (
            <div className="pipeline-metadata-item" key={field}>
              <dt>{field.replace(/_/g, " ")}</dt>
              <dd>
                {field === "extracted_at"
                  ? formatTimestamp(metadata?.[field]) ?? "Unavailable"
                  : displayMetadata(metadata?.[field])}
              </dd>
            </div>
          ))}
        </dl>
        <p className="pipeline-disclaimer">
          Dashboard extraction status is not proof of an Airflow DAG run, dbt test
          result, or infrastructure health.
        </p>
      </section>

      <BatchAttribution />
    </div>
  );
}
