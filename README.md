
# CRYPTIQ — Cryptocurrency Market Intelligence

![Python](https://img.shields.io/badge/Python-3.12-blue)
![AWS](https://img.shields.io/badge/AWS-Lambda%20%7C%20S3-FF9900)
![Databricks](https://img.shields.io/badge/Databricks-PySpark-FF3621)
![dbt](https://img.shields.io/badge/dbt-Transformation-FF694B)
![Airflow](https://img.shields.io/badge/Apache%20Airflow-3.4.0-017CEE)
![React](https://img.shields.io/badge/React-Dashboard-61DAFB)
![Docker](https://img.shields.io/badge/Docker-Containerized-2496ED)
![Vercel](https://img.shields.io/badge/Vercel-Deployment-black)
![CI](https://github.com/YashMalviya01/Crypto-Data-Engineering-End-to-End-Project/actions/workflows/ci.yml/badge.svg)

## Project Overview

Live Dashboard Link - https://crypto-data-engineering-end-to-end.vercel.app/

CRYPTIQ is an end-to-end cryptocurrency market intelligence platform that transforms live cryptocurrency API data into validated, analytics-ready datasets through a cloud-based Medallion architecture.

The platform integrates serverless ingestion, distributed data processing, incremental transformations, dimensional modeling, workflow orchestration, automated data quality validation, secure data publication, and an interactive analytics dashboard.

Unlike projects built exclusively on static datasets, CRYPTIQ retrieves actual cryptocurrency market data from the CoinGecko API and processes it through a repeatable batch pipeline.

## Project Highlights

| Metric | Achievement |
|---|---:|
| Live API datasets | 6 |
| Tracked market cryptocurrencies per snapshot | 250 |
| Tracked exchanges per snapshot | 100 |
| Physical Delta Lake tables | 22 |
| Bronze tables | 6 |
| Silver tables | 6 |
| Gold dimension tables | 4 |
| Gold fact tables | 6 |
| dbt models | 22 |
| Passed dbt data quality tests | 127 |
| Passed Python backend tests | 51 |
| Total passed dbt and Python tests | 178 |
| Airflow orchestration tasks | 8 |
| Interactive dashboard pages | 7 |
| Automated CI jobs | 6 |

## System Architecture

```mermaid
flowchart TD
    API["CoinGecko API<br/>6 Live Datasets"]
    LAMBDA["AWS Lambda<br/>Serverless Python Ingestion"]
    RAW["Amazon S3<br/>Raw JSON Storage"]

    subgraph DB["Databricks and dbt — Medallion Architecture"]
        BRONZE["Bronze Layer<br/>6 Raw Delta Tables"]
        SILVER["Silver Layer<br/>6 Cleansed Delta Tables"]
        STAGING["dbt Staging<br/>6 Ephemeral Models"]
        BUSINESS["dbt Business Layer<br/>6 Views"]
        GOLD["Gold Layer<br/>4 Dimensions + 6 Facts"]
        QUALITY["dbt Data Quality Validation"]
        BRONZE --> SILVER
        SILVER --> STAGING
        STAGING --> BUSINESS
        BUSINESS --> GOLD
        GOLD --> QUALITY
    end

    PUBLISH["Python Publishing Engine<br/>Snapshot Validation and Serialization"]
    SERVING["Amazon S3<br/>Dashboard Serving Layer"]
    VERCEL["Vercel Serverless API"]
    REACT["CRYPTIQ React Dashboard<br/>7 Intelligence Pages"]
    AIRFLOW["Apache Airflow<br/>8-Task Orchestration"]
    CI["GitHub Actions<br/>6 CI Jobs"]

    API --> LAMBDA
    LAMBDA --> RAW
    RAW --> BRONZE
    QUALITY --> PUBLISH
    PUBLISH --> SERVING
    SERVING --> VERCEL
    VERCEL --> REACT

    AIRFLOW -.-> LAMBDA
    AIRFLOW -.-> BRONZE
    AIRFLOW -.-> BUSINESS
    AIRFLOW -.-> QUALITY
    AIRFLOW -.-> PUBLISH
    CI -.-> DB
    CI -.-> PUBLISH
    CI -.-> REACT

    style API fill:#2563eb,color:#fff
    style LAMBDA fill:#ff9900,color:#000
    style RAW fill:#569a31,color:#fff
    style BRONZE fill:#cd7f32,color:#fff
    style SILVER fill:#c0c0c0,color:#000
    style GOLD fill:#ffd700,color:#000
    style AIRFLOW fill:#017cee,color:#fff
    style SERVING fill:#569a31,color:#fff
    style REACT fill:#172033,color:#61dafb
```

## Technology Stack

| Category | Technologies |
|---|---|
| Programming | Python, SQL, JavaScript |
| API ingestion | CoinGecko API, Requests, boto3 |
| Cloud computing | AWS Lambda |
| Cloud storage | Amazon S3 |
| Distributed processing | Databricks, Apache Spark, PySpark |
| Storage format | Delta Lake, Parquet |
| Data transformation | dbt Core, dbt Databricks |
| Data modeling | Dimensional modeling, incremental MERGE |
| Orchestration | Apache Airflow, CeleryExecutor |
| Infrastructure | Docker, Docker Compose, PostgreSQL, Redis |
| Backend | Python, Pandas, PyArrow, Delta Lake, DataFusion |
| Frontend | React, Vite, Tailwind CSS, Recharts |
| Deployment | Vercel |
| Testing | pytest, dbt tests, Ruff |
| Security | AWS IAM, Gitleaks, S3 encryption |
| Version control | Git, GitHub |
| Continuous integration | GitHub Actions |
| Dependency management | uv, npm |

## Data Sources

CRYPTIQ consumes six CoinGecko API endpoints.

| Dataset | Endpoint | Purpose |
|---|---|---|
| Coin markets | `/coins/markets` | Prices, volume, market capitalization and price changes |
| Global market | `/global` | Global cryptocurrency market statistics |
| Categories | `/coins/categories` | Category-level market performance |
| Exchanges | `/exchanges` | Exchange volume, trust scores and metadata |
| Trending coins | `/search/trending` | Trending cryptocurrency rankings |
| Coin metadata | `/coins/list` | Cryptocurrency reference information |

Market and exchange datasets are limited to 250 and 100 records per snapshot respectively. Other dataset sizes depend on API responses.

## Data Ingestion

AWS Lambda retrieves cryptocurrency data from CoinGecko and stores timestamped JSON snapshots in Amazon S3.

Key features:

- Serverless ingestion using Python and boto3.
- Six independent dataset extraction operations.
- API response and record-count validation.
- Date-partitioned raw storage.
- Timestamped filenames.
- Structured ingestion manifests.
- Explicit failure handling.
- Dataset-level ingestion metadata.

### Raw Storage Structure

```text
s3://<bucket-name>/
├── raw/
│   ├── coin_markets/YYYY/MM/DD/
│   ├── global_market/YYYY/MM/DD/
│   ├── categories/YYYY/MM/DD/
│   ├── exchanges/YYYY/MM/DD/
│   ├── trending/YYYY/MM/DD/
│   └── coin_metadata/YYYY/MM/DD/
├── bronze/
├── silver/
├── gold/
└── dashboard/
    └── serving/
        └── latest.json
```

## Medallion Architecture

### Bronze Layer

The Bronze layer preserves source data with minimal transformation.

- Recursive JSON file ingestion.
- Raw JSON preservation.
- Source file tracking.
- Ingestion and processing timestamps.
- External Delta Lake tables.
- Idempotent MERGE operations based on source file identity.

### Silver Layer

The Silver layer converts raw API responses into structured analytical datasets.

- Explicit PySpark schemas.
- JSON parsing and nested array expansion.
- Data type normalization.
- Standardized column naming.
- Snapshot date extraction.
- Duplicate prevention.
- Incremental processing using source-file and entity-level keys.

### Gold Layer

The Gold layer implements business-ready dimensional models using dbt.

- Six ephemeral staging models.
- Six business transformation views.
- Four dimension tables.
- Six fact tables.
- Incremental fact processing.
- Deterministic surrogate keys.
- Business metric calculations.
- Data quality assertions.

## Dimensional Modeling

### Dimension Tables

| Table | Description |
|---|---|
| `dim_coins` | Cryptocurrency reference information |
| `dim_categories` | Cryptocurrency market categories |
| `dim_exchanges` | Exchange reference information |
| `dim_date` | Calendar and date attributes |

### Fact Tables

| Table | Grain |
|---|---|
| `fact_coin_market` | One cryptocurrency per source snapshot |
| `fact_global_market` | One global market record per source snapshot |
| `fact_category_performance` | One category per source snapshot |
| `fact_exchange_volume` | One exchange per source snapshot |
| `fact_trending_coins` | One trending cryptocurrency per source snapshot |
| `fact_daily_coin_performance` | One cryptocurrency per calendar date |

Daily performance metrics are calculated from observed snapshots. Snapshot-based trading volumes are not incorrectly summed as independent transaction volumes.

Exchange trading volume retains its BTC denomination.

### dbt Lineage

![dbt lineage](docs/screenshots/03-dbt-lineage.png)

## Workflow Orchestration

Apache Airflow coordinates the complete data engineering workflow.

```mermaid
flowchart TD
    A["1. Ingest Cryptocurrency Data"]
    B["2. Run Databricks Pipeline"]
    C["3. Validate dbt Sources"]
    D["4. Build Silver Business Models"]
    E["5. Build Gold Dimensions"]
    F["6. Build Gold Facts"]
    G["7. Validate Data Quality"]
    H["8. Publish Dashboard Data"]

    A --> B --> C --> D --> E --> F --> G --> H
```

The pipeline uses:

- AWS Lambda invocation.
- Databricks Jobs API integration.
- Airflow XCom metadata transfer.
- Sequential task dependencies.
- Ingestion manifest validation.
- Task execution timeouts.
- Single active DAG run.
- Failure-aware downstream execution.
- Data quality checks before dashboard publication.

The DAG is manually triggered to control cloud resource consumption.

### Historical Execution Evidence

![Airflow execution](docs/screenshots/05-airflow-pipeline.png)

The screenshot shows the earlier seven-task pipeline completing successfully in 13 minutes and 54 seconds. Dashboard publication was subsequently integrated as the eighth task, and the extended workflow was successfully executed.

## Dashboard Publishing Engine

The Python backend reads Gold Delta tables directly from Amazon S3 using Delta Lake and DataFusion.

The publishing engine implements:

- Validation of all ten Gold tables.
- Required-column and unique-key validation.
- Ingestion manifest reconciliation.
- Dataset freshness verification.
- Snapshot record-count validation.
- Explicit public-field allowlists.
- Strict JSON serialization.
- Atomic local file writes.
- Conditional S3 object publication.
- Protection against stale snapshot replacement.
- Concurrent publication conflict handling.
- Maximum payload size of 4 MB.

The dashboard consumes a consolidated JSON snapshot rather than querying Databricks directly for every browser request.

## CRYPTIQ Analytics Dashboard

The dashboard provides seven interactive intelligence modules.

| Module | Features |
|---|---|
| Market Overview | Global market KPIs, market dominance and momentum |
| Coin Explorer | Searchable cryptocurrency data and detailed metrics |
| Market Analytics | Rankings, historical observations and performance analysis |
| Category Intelligence | Category rankings and market performance |
| Exchange Intelligence | Exchange volume, trust scores and geographic distribution |
| Trending Coins | Trending cryptocurrency rankings |
| Pipeline Monitoring | Dataset freshness, table statistics and extraction validation |

### Frontend Features

- Responsive dark-themed interface.
- Interactive charts.
- Searchable and sortable data tables.
- Pagination.
- Configurable automatic refresh.
- Manual refresh controls.
- Snapshot freshness indicators.
- Loading and error states.
- Preservation of previously valid data during API failures.
- Route-level lazy loading.
- Direct URL navigation.

Dashboard data is batch-refreshed. Browser polling checks for newly published snapshots and does not initiate upstream ingestion.

Dashboard screenshots containing third-party market data are retained privately pending confirmation of redistribution permissions.

## Data Quality and Testing

### dbt Data Quality Tests

127 dbt tests passed during live pipeline execution.

Validation includes:

- Not-null constraints.
- Uniqueness checks.
- Accepted values.
- Referential integrity.
- Non-negative market metrics.
- Snapshot grain validation.
- Daily cryptocurrency grain validation.
- Daily price-range validation.
- Exchange metric validation.

### Python Backend Tests

51 automated pytest tests passed.

Test coverage includes:

- Snapshot selection.
- Manifest reconciliation.
- Freshness validation.
- Gold table validation.
- Public-field allowlists.
- Invalid record rejection.
- Strict JSON serialization.
- Payload limits.
- Atomic file writes.
- Conditional S3 publication.
- Stale publication rejection.
- Concurrent publication conflicts.
- Required dashboard sections.

S3 conflict scenarios are tested using mocked AWS responses.

Run the backend tests locally:

```bash
uv sync --locked
uv run python -m pytest tests/ -v --tb=short
```

## Continuous Integration

GitHub Actions automatically validates repository changes.

| CI Job | Responsibility |
|---|---|
| Python Validation | Compilation, critical Ruff checks and pytest |
| dbt Project Validation | Project parsing using a credential-free CI profile |
| Databricks Notebook Validation | Notebook structure and Python syntax |
| React Production Build | Dependency installation and frontend compilation |
| Repository Security Checks | Sensitive file and credential-pattern detection |
| Gitleaks Secret Scanning | Git history and committed-file secret scanning |

### Successful CI Execution

![GitHub Actions](docs/screenshots/08-backend-testing-ci.png)

All six CI jobs completed successfully in the recorded execution.

CI performs offline validation without production cloud credentials. Live dbt tests are executed separately through Airflow.

Vercel deployment is GitHub-connected but is not currently gated on successful CI completion.

## Security Architecture

CRYPTIQ implements several layers of security:

- Private Amazon S3 storage.
- S3 Block Public Access.
- Server-side S3 encryption.
- Separate AWS IAM identities for ingestion, orchestration and publication.
- Restricted dashboard-serving IAM permissions.
- Server-side AWS credentials.
- Git-ignored environment files.
- Explicit public-field allowlists.
- GET-only dashboard API.
- Automated secret scanning.
- Credential-free CI validation.

The Vercel API retrieves only the designated dashboard-serving object.

A private S3 bucket does not automatically make the dashboard API private. Public access and third-party data redistribution requirements must be addressed before public promotion.

## Repository Structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── airflow/
│   ├── dags/
│   │   └── crypto_pipeline.py
│   ├── publisher/
│   ├── Dockerfile
│   ├── docker-compose.yaml
│   ├── requirements.txt
│   └── requirements-dbt.txt
├── aws/
│   └── lambda/
│       └── lambda_function.py
├── crypto_dbt/
│   ├── macros/
│   ├── models/
│   │   ├── bronze/
│   │   ├── silver/
│   │   └── gold/
│   ├── tests/
│   ├── dbt_project.yml
│   └── profiles.example.yml
├── dashboard/
│   ├── backend/
│   │   ├── config.py
│   │   ├── extract_data.py
│   │   ├── publish_data.py
│   │   └── utils/
│   └── frontend/
│       ├── api/
│       ├── public/
│       ├── scripts/
│       └── src/
├── databricks/
│   ├── bronze/
│   └── silver/
├── docs/
│   └── screenshots/
├── src/
│   ├── ingestion/
│   └── utils/
├── tests/
│   └── test_backend.py
├── .env.example
├── .gitignore
├── .gitleaks.toml
├── pyproject.toml
├── uv.lock
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.12 for local development.
- uv package manager.
- Node.js 24 and npm.
- Docker Desktop and Docker Compose.
- AWS account and AWS CLI.
- CoinGecko API credentials.
- Databricks workspace and SQL warehouse.
- Appropriate AWS IAM permissions.

### Clone the Repository

```bash
git clone https://github.com/YashMalviya01/Crypto-Data-Engineering-End-to-End-Project.git

cd Crypto-Data-Engineering-End-to-End-Project

uv sync --locked
```

### Configure Environment Variables

```bash
cp .env.example .env
cp airflow/.env.example airflow/.env
cp airflow/publisher/.env.example airflow/publisher/.env
cp crypto_dbt/profiles.example.yml crypto_dbt/profiles.yml
cp dashboard/frontend/.env.example dashboard/frontend/.env.local
```

Populate the environment files with your own credentials and resource identifiers.

Review the configuration templates against the Docker Compose environment settings. Update project-specific S3 paths, AWS profile names, IAM identities and Databricks catalog settings before execution.

Never commit populated credential files.

### Build the Airflow Image

```bash
docker build \
  -t cryptiq-airflow:latest \
  -f airflow/Dockerfile \
  airflow
```

After configuring AWS, Databricks, Airflow and the required publisher environment:

```bash
cd airflow

docker compose up airflow-init

docker compose up -d
```

Initialize the isolated publisher virtual environment inside the worker:

```bash
docker compose exec airflow-worker \
  python -m venv /opt/airflow/publisher/.venv

docker compose exec airflow-worker \
  /opt/airflow/publisher/.venv/bin/python \
  -m pip install \
  -r /opt/airflow/publisher/requirements.txt
```

Airflow UI: `http://localhost:8082`

### Trigger the Pipeline

After provisioning the cloud resources, configuring the Databricks job and validating the dbt connection:

```bash
docker compose exec airflow-scheduler \
  airflow dags trigger crypto_data_engineering_pipeline
```

### Run the Frontend Locally

```bash
cd dashboard/frontend

npm ci
npm run dev:api
```

In a separate terminal:

```bash
cd dashboard/frontend

npm run dev
```

Local dashboard: `http://localhost:5173`

A valid published S3 snapshot and configured server-side AWS credentials are required.

## Deployment

The React frontend is deployed through Vercel.

| Setting | Configuration |
|---|---|
| Framework | Vite |
| Root directory | `dashboard/frontend` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| API endpoint | `/api/dashboard` |

The serverless API reads the latest validated dashboard snapshot from Amazon S3.

Public demonstration access is subject to applicable data licensing and redistribution requirements.

## Engineering Decisions

| Decision | Rationale |
|---|---|
| Batch processing | Controls API usage and cloud resource consumption |
| Serverless ingestion | Avoids maintaining a dedicated ingestion server |
| S3-backed Delta Lake | Separates storage from processing |
| Medallion architecture | Separates raw, cleansed and business-ready data |
| Incremental MERGE | Supports repeatable processing and duplicate prevention |
| Dimensional modeling | Provides consistent analytical grains |
| Airflow orchestration | Coordinates dependencies and validation |
| Consolidated serving snapshot | Avoids per-request Databricks queries |
| Conditional S3 publication | Protects against stale and conflicting updates |
| Isolated publisher environment | Reduces dependency conflicts |
| Independent Docker image | Removes reliance on another project's Airflow image |
| Automated CI | Detects code and repository issues before integration |

## Known Limitations

- The platform uses batch snapshots rather than streaming market data.
- Historical analytics depend on accumulated observations.
- CoinGecko API limits affect ingestion frequency and dataset coverage.
- Public redistribution permissions require confirmation.
- The independent Airflow image passed dependency and migration checks, but a complete pipeline rerun on that image remains outstanding.
- Repository notebook exports may differ from the latest deployed Databricks workspace notebooks.
- Configuration templates require environment-specific customization.
- Live cloud execution is not part of credential-free CI.
- Vercel deployment is not gated on CI completion.
- Routine credential rotation was deferred.

## Future Enhancements

- Scheduled cloud-hosted orchestration.
- Infrastructure as Code using Terraform.
- Short-lived AWS credentials and managed secrets.
- Authenticated dashboard access.
- Expanded historical analytics.
- Automated deployment quality gates.
- Operational alerting and monitoring.

## Author

**Yash Malviya**

Data Engineering | Python | SQL | AWS | Databricks | dbt | Apache Airflow

GitHub: [YashMalviya01](https://github.com/YashMalviya01)

## Acknowledgements

Market data provided by [CoinGecko](https://www.coingecko.com/).

This project was developed for educational, engineering demonstration and portfolio purposes. Third-party data remains subject to the applicable provider terms.
