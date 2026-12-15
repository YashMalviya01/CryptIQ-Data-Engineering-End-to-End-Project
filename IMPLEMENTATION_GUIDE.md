# CRYPTIQ — Implementation Guide

Author: Yash Malviya

This guide records the successful implementation sequence. Commands are reconstruction examples, not a verbatim terminal transcript. Cloud identifiers, credentials and environment-specific settings must be supplied by the operator.

## 1. Architecture
CoinGecko → Lambda → S3 raw JSON → Databricks Bronze/Silver Delta → dbt business views and Gold → Python publisher → S3 serving JSON → Vercel API → React. Airflow coordinates batch execution; GitHub Actions validates changes.

## 2–8. Local environment and repository
On macOS, install Git, uv, AWS CLI, Docker Desktop and Node.js 24. Use Python 3.12 locally.

```bash
uv init --python 3.12
uv venv --python 3.12
source .venv/bin/activate
git init -b main
uv add requests boto3 python-dotenv
uv add --dev pytest ruff
```
Create src/ingestion, src/utils, aws/lambda, aws/iam, databricks/bronze, databricks/silver, airflow/dags, data/raw, data/processed, tests, docs and .github/workflows. Ignore populated environment files, profiles.yml, credentials, virtual environments, caches, logs, generated data, node_modules, dist and Lambda ZIP packages. Preserve example templates and lockfiles. For an existing clone use `uv sync --locked` instead of initializing a new project.

## 9–13. API ingestion
Register for CoinGecko Demo API access. Use https://api.coingecko.com/api/v3 and the x-cg-demo-api-key header, loaded from an environment variable. Test /simple/price, then /coins/markets with USD, market_cap_desc, per_page=250, page=1, sparkline=false and price_change_percentage=1h,24h,7d. Implement a reusable requests.Session client with a 30-second timeout, HTTP status checks and nonempty response validation.

Six datasets: coin_markets (/coins/markets), global_market (/global), categories (/coins/categories), exchanges (/exchanges, per_page=100, page=1), trending (/search/trending), coin_metadata (/coins/list, include_platform=false). Save dataset, ingestion timestamp and data in JSON envelopes. Store files under raw/{dataset}/YYYY/MM/DD/ with timestamped names.

```bash
uv run python -m src.ingestion.fetch_all_data
```

## 14–18. AWS infrastructure and Lambda
Create a private general-purpose S3 bucket in ap-southeast-2 with Block Public Access, bucket-owner-enforced ownership and SSE-S3. Configure named AWS CLI profiles for ingestion, publisher and serving identities. Use least-privilege policies: ingestion writes raw objects, publisher reads Gold and reads/writes dashboard objects, Vercel reads only dashboard/serving/latest.json, Airflow invokes only the ingestion Lambda. The Lambda execution role also needs CloudWatch logging. Do not put AWS credentials into Lambda code.

Deploy aws/lambda/lambda_function.py with its dependencies in a ZIP, Python 3.12 ARM64, handler lambda_function.lambda_handler, environment COINGECKO_API_KEY, COINGECKO_BASE_URL and S3_BUCKET_NAME. The project used manual invocation rather than EventBridge scheduling. Configure adequate timeout and memory for six requests. Verify all six S3 objects and successful invocation.

The final handler emits a versioned manifest with request ID, ingestion start/end, dataset names, source paths, record counts, timestamps and success statuses. Reject incomplete ingestion. A recorded successful invocation returned 21,978 records across six datasets (250 market, 1 global, 785 categories, 100 exchanges, 15 trending, 20,827 metadata).

## 19–21. Databricks Medallion processing
Configure Unity Catalog storage credentials and an external location for the S3 bucket. Create catalog crypto and schemas bronze, silver and gold. Use serverless notebooks and external Delta tables. Import the repository notebooks; compare them with the deployed versions because exports may be older.

Bronze notebook: read raw JSON recursively with binaryFile, decode UTF-8, preserve raw_json and source_file, capture source modification and ingestion timestamps, validate all six datasets, MERGE by source_file. Silver notebook: explicit JSON schemas, FAILFAST parsing, explode arrays, normalize fields and types, derive UTC snapshot dates, preserve source metadata, MERGE by source_file plus entity key (global by source_file). Validate non-null keys and uniqueness. Repeat execution to verify idempotency.

Create Databricks job crypto_data_pipeline with bronze_ingestion followed by silver_transformation, both serverless. Record the job ID in Airflow configuration. A historical job completed in 7m 31s.

## 22. dbt transformation
```bash
uv add dbt-core dbt-databricks
cp crypto_dbt/profiles.example.yml crypto_dbt/profiles.yml
uv run --env-file .env dbt debug --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt parse --project-dir crypto_dbt --profiles-dir crypto_dbt
```
Set Databricks host, SQL warehouse HTTP path and token in .env. Use catalog crypto, schema gold, four threads. Configure custom schema macro and external Gold locations. Define 12 Bronze/Silver sources, six ephemeral staging models, six business views, four dimensions and six facts. Gold facts use incremental MERGE and deterministic keys.

Dimensions: dim_coins, dim_categories, dim_exchanges, dim_date. Snapshot facts: fact_coin_market, fact_global_market, fact_category_performance, fact_exchange_volume, fact_trending_coins. Daily fact: fact_daily_coin_performance (coin/date grain). Daily aggregates describe observed snapshots, not continuous trading activity. Exchange volume remains BTC-denominated.

```bash
uv run --env-file .env dbt test --select source:* --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt run --select path:models/silver/business --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt run --select path:models/gold/dimensions --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt run --select path:models/gold/facts --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt test --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt docs generate --project-dir crypto_dbt --profiles-dir crypto_dbt
uv run --env-file .env dbt docs serve --port 8081 --project-dir crypto_dbt --profiles-dir crypto_dbt
```
Recorded result: 127 dbt tests passed; 22 physical Delta tables (6 Bronze, 6 Silver, 10 Gold), plus 6 business views. Staging models are ephemeral.

## 23–24. Airflow orchestration and end-to-end execution
Use Docker Compose with CeleryExecutor, PostgreSQL and Redis. Isolate project as crypto-airflow and bind UI to localhost:8082. Configure .env using the example template, checking actual Compose variable names, generate Fernet/JWT secrets and set Databricks job ID, AWS Lambda function and credentials. Initially the project reused a working Airflow image; the independent image was built later (section 28).

The final DAG crypto_data_engineering_pipeline has schedule=None, catchup=False, max_active_runs=1 and eight sequential tasks:
1. ingest_crypto_data — synchronous Lambda invocation and manifest validation.
2. run_databricks_pipeline — launch job and require success.
3. validate_dbt_sources.
4. build_silver_business.
5. build_gold_dimensions.
6. build_gold_facts.
7. validate_data_quality.
8. publish_dashboard_data — reconcile five snapshot facts with ingestion manifest passed via XCom.

Mount the dbt project, DAGs and publisher files in the appropriate services. After initialization and provisioning, unpause the DAG in the UI and trigger it manually:

```bash
cd airflow
docker compose exec airflow-scheduler airflow dags trigger crypto_data_engineering_pipeline
```
The earlier seven-task run completed in 13m 54s. The extended eight-task workflow also completed successfully on the original image. Verify raw objects, Bronze/Silver/Gold counts, external table locations and dbt test results.

## 25. Dashboard backend and publication
```bash
uv add deltalake pandas pyarrow
```
Use dashboard/backend/config.py for Gold paths, table names, schema version and limits. Read external Delta tables via DeltaTable.to_pandas(engine="datafusion"). Validate all ten Gold tables, latest snapshot source identity, timestamps, key uniqueness, expected counts and manifest agreement. Reject future or stale snapshots. Explicitly allowlist public fields; omit source_file. Build eight JSON sections (metadata, market_overview, coin_explorer, market_analytics, category_intelligence, exchange_intelligence, trending_coins, pipeline_monitoring). Limit daily history to seven days and global history to 168 snapshots.

Strict JSON serialization rejects nonfinite numbers; payload limit 4,000,000 bytes. Atomic local writes use temporary files and os.replace. S3 publication uses IfNoneMatch for first publication or IfMatch with existing ETag, rejecting older dataset versions and conflicts. Automated upload requires manifest and minimum ingestion timestamp. Manual dry run:

```bash
uv run python -m dashboard.backend.publish_data --no-local
```

Create isolated publisher environment in the Airflow worker (mount publisher directory writable and backend read-only):

```bash
cd airflow
docker compose exec airflow-worker python -m venv /opt/airflow/publisher/.venv
docker compose exec airflow-worker /opt/airflow/publisher/.venv/bin/python -m pip install -r /opt/airflow/publisher/requirements.txt
```
Publisher pins: deltalake 1.7.0, pandas 3.1.2, pyarrow 26.0.1, boto3 1.43.117. Populate publisher/.env with dedicated publisher credentials and restrict permissions. The DAG calls the publisher with --automated --upload --no-local --minimum-ingestion-time and --expected-snapshots-file. A recorded published snapshot was 1,285,387 bytes.

Frontend: React, Vite, Tailwind, Recharts, React Router and Lucide. Seven pages: overview, markets, analytics, categories, exchanges, trending and pipeline. Implement shared dashboard context, polling with visibility pause, stale snapshot protection, manual refresh, search/sort/pagination, lazy routes and error recovery. Pipeline monitoring reports dataset/extraction state, not live Airflow service health.

```bash
cd dashboard/frontend
npm ci
npm run dev:api
# Separate terminal in dashboard/frontend:
npm run dev
```
Local API bridge listens on 127.0.0.1:3001; Vite on localhost:5173. Populate .env.local with DASHBOARD_AWS_REGION, DASHBOARD_S3_BUCKET, DASHBOARD_AWS_ACCESS_KEY_ID and DASHBOARD_AWS_SECRET_ACCESS_KEY. Never prefix secrets with VITE_.

## 26. GitHub and CI
Commit source, templates and lockfiles; exclude credentials and generated data. Push main to GitHub. Configure .github/workflows/ci.yml for pushes, pull requests and manual runs. Six jobs: Python compile/Ruff/pytest, dbt parse with dummy profile, notebook JSON/Python syntax, React production build, sensitive-file checks, Gitleaks history and committed-tree scanning. Use narrowly scoped false-positive exclusions for the two verified frontend field names. CI uses no production cloud credentials.

```bash
uv run python -m pytest tests/ -v --tb=short
```
51 backend tests passed, including mocked S3 conditional-write scenarios. Combined with 127 live dbt tests, 178 tests passed across the two suites. CI does not execute live dbt tests or prove actual AWS concurrency enforcement.

## 27. Vercel and security
Configure Vercel Vite project with root dashboard/frontend, install npm ci, build npm run build, output dist. Set four server-side dashboard AWS environment variables with the dedicated read-only identity. API GET retrieves only dashboard/serving/latest.json; other methods return 405. Add vercel.json rewrite for frontend routes excluding /api/. Verify seven frontend routes return HTML 200 and API returns JSON 200. GET returned 200; POST, PUT, PATCH, DELETE returned 405.

Private S3 and GET-only API do not provide dashboard authentication. Public redistribution permission remains unresolved; restrict or disable public access before promotion. CI is not a Vercel deployment gate. Routine credential rotation was deferred.

## 28. Independent Docker environment and cleanup
Build airflow/Dockerfile from apache/airflow:3.4.0-python3.13. Install pinned requirements into the Airflow environment and run pip check. Verified pins: Airflow 3.4.0, boto3/botocore 1.43.117, databricks-sdk 0.47.0, dbt-core 1.12.8, dbt-databricks 1.10.9, dbt-spark 1.11.1.

```bash
docker build -t cryptiq-airflow:latest -f airflow/Dockerfile airflow
docker run --rm --entrypoint dbt cryptiq-airflow:latest --version
docker run --rm --entrypoint python cryptiq-airflow:latest -m pip check
```
Set AIRFLOW_IMAGE_NAME=cryptiq-airflow:latest in airflow/.env. With no active runs, recreate services using `docker compose up -d --no-build --pull never`. Verify worker image, DAG imports and publisher pip check. Migration checks passed; full eight-task rerun on the new image remains outstanding. Retain original image for rollback.

Remove redundant .gitkeep files and untrack .user.yml. Populate root, Airflow and publisher environment templates and dbt profile template. Restrict populated credential files to owner access. Update project metadata and lockfile. Commit 390d885 recorded cleanup.

## 29. Portfolio documentation
Add README architecture and orchestration Mermaid diagrams, technology stack, modeling grains, verified metrics, setup instructions and limitations. Include engineering screenshots after checking for secrets and private infrastructure identifiers. Exclude unrelated Walmart evidence and retain third-party dashboard data screenshots privately pending permission. README commit a60ba1b pushed to main.

## 30. Final verification and limitations
Check GitHub Actions for the latest commit, verify clean git status and keep this guide with the repository. Cloud resources and identifiers are environment-specific; this guide is not a fully automated provisioning script. Notebook exports may lag deployed workspace code, templates need environment-specific review, new-image full execution remains unverified, and public data access/redistribution and deployment gating remain open. Do not describe the platform as streaming, authenticated, or fully production-hardened.
