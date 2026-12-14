import os
import json
import logging
import subprocess
import tempfile

from pathlib import Path
from datetime import datetime, timedelta, timezone
from airflow.sdk import dag, task


logger = logging.getLogger(__name__)

DBT_PROJECT_DIR = "/opt/airflow/crypto_dbt"

PUBLISHER_PYTHON = (
    "/opt/airflow/publisher/.venv/bin/python"
)

S3_BUCKET = "crypto-market-intelligence-yash"

DATASETS = [
    "coin_markets",
    "global_market",
    "categories",
    "exchanges",
    "trending",
    "coin_metadata",
]

FACT_DATASET_MAPPING = {
    "fact_coin_market": "coin_markets",
    "fact_global_market": "global_market",
    "fact_category_performance": "categories",
    "fact_exchange_volume": "exchanges",
    "fact_trending_coins": "trending",
}

EXPECTED_COUNTS = {
    "coin_markets": 250,
    "global_market": 1,
    "exchanges": 100,
}


# =========================================================
# dbt command runner
# =========================================================

def run_dbt(*args):

    command = [
        "dbt",
        *args,
        "--project-dir",
        DBT_PROJECT_DIR,
        "--profiles-dir",
        DBT_PROJECT_DIR,
    ]

    subprocess.run(
        command,
        cwd=DBT_PROJECT_DIR,
        check=True,
    )


# =========================================================
# Manifest validation
# =========================================================

def validate_ingestion_manifest(payload):

    if payload.get("manifest_version") != "1.0.0":
        raise RuntimeError(
            "Missing or unsupported ingestion manifest"
        )

    if set(payload.get("successful", [])) != set(DATASETS):
        raise RuntimeError(
            "Incomplete successful dataset list"
        )

    if payload.get("failed") != []:
        raise RuntimeError(
            "Lambda reported failed datasets"
        )

    manifest = payload.get("ingestion_manifest")

    if not isinstance(manifest, dict):
        raise RuntimeError(
            "Missing ingestion manifest"
        )

    if set(manifest) != set(DATASETS):
        raise RuntimeError(
            "Incomplete ingestion manifest"
        )

    started_at = datetime.fromisoformat(
        payload["ingestion_started_at"]
    )

    completed_at = datetime.fromisoformat(
        payload["ingestion_completed_at"]
    )

    if not (
        started_at
        <= completed_at
        <= datetime.now(timezone.utc)
    ):
        raise RuntimeError(
            "Invalid ingestion time boundaries"
        )

    for dataset in DATASETS:

        entry = manifest[dataset]

        if entry.get("dataset") != dataset:
            raise RuntimeError(
                f"Dataset mismatch: {dataset}"
            )

        if entry.get("status") != "SUCCESS":
            raise RuntimeError(
                f"Ingestion failed: {dataset}"
            )

        count = entry.get("record_count")

        if type(count) is not int or count <= 0:
            raise RuntimeError(
                f"Invalid record count: {dataset}"
            )

        expected_count = EXPECTED_COUNTS.get(dataset)

        if (
            expected_count is not None
            and count != expected_count
        ):
            raise RuntimeError(
                f"Unexpected record count: {dataset}"
            )

        s3_key = entry["s3_key"]

        if not s3_key.startswith(f"raw/{dataset}/"):
            raise RuntimeError(
                f"Invalid S3 key: {dataset}"
            )

        expected_source = f"s3://{S3_BUCKET}/{s3_key}"

        if entry["source_file"] != expected_source:
            raise RuntimeError(
                f"Invalid source file: {dataset}"
            )

        ingested_at = datetime.fromisoformat(
            entry["ingested_at"]
        )

        if not started_at <= ingested_at <= completed_at:
            raise RuntimeError(
                f"Invalid ingestion timestamp: {dataset}"
            )

        logger.info(
            "Manifest validated: %s | Records: %s",
            dataset,
            count,
        )

    return manifest


# =========================================================
# Airflow DAG
# =========================================================

@dag(
    dag_id="crypto_data_engineering_pipeline",
    description="End-to-end Crypto Market Intelligence Pipeline",
    start_date=datetime(2026, 12, 14, tzinfo=timezone.utc),
    schedule=None,
    catchup=False,
    max_active_runs=1,
    default_args={
        "owner": "yash",
        "retries": 0,
    },
    tags=[
        "crypto",
        "aws",
        "databricks",
        "dbt",
        "data-engineering",
        "dashboard",
    ],
)
def crypto_pipeline():

    # =====================================================
    # Task 1: AWS Lambda ingestion
    # =====================================================

    @task(execution_timeout=timedelta(minutes=10))
    def ingest_crypto_data():

        import boto3
        from botocore.config import Config

        client = boto3.client(
            "lambda",
            region_name=os.environ["AWS_DEFAULT_REGION"],
            config=Config(
                connect_timeout=10,
                read_timeout=360,
                retries={"total_max_attempts": 1},
            ),
        )

        response = client.invoke(
            FunctionName=os.environ[
                "AWS_LAMBDA_FUNCTION_NAME"
            ],
            InvocationType="RequestResponse",
            Payload=json.dumps({
                "datasets": DATASETS
            }).encode("utf-8"),
        )

        if response["StatusCode"] != 200:
            raise RuntimeError(
                "Lambda invocation failed"
            )

        if response.get("FunctionError"):
            raise RuntimeError(
                "Lambda execution failed"
            )

        payload = json.loads(
            response["Payload"].read().decode("utf-8")
        )

        successful = payload.get("total_successful", 0)
        failed = payload.get("total_failed", 0)

        if successful != len(DATASETS) or failed != 0:
            raise RuntimeError(
                f"Ingestion incomplete: "
                f"{successful} successful, "
                f"{failed} failed"
            )

        manifest = validate_ingestion_manifest(payload)

        expected_snapshots = {
            fact_table: {
                "source_file": manifest[dataset]["source_file"],
                "record_count": manifest[dataset]["record_count"],
                "ingested_at": manifest[dataset]["ingested_at"],
            }
            for fact_table, dataset
            in FACT_DATASET_MAPPING.items()
        }

        logger.info(
            "AWS ingestion completed: %s datasets",
            successful,
        )

        return {
            "successful": successful,
            "failed": failed,
            "lambda_request_id": payload["lambda_request_id"],
            "ingestion_started_at": payload["ingestion_started_at"],
            "ingestion_completed_at": payload["ingestion_completed_at"],
            "expected_snapshots": expected_snapshots,
        }

    # =====================================================
    # Task 2: Databricks Bronze and Silver
    # =====================================================

    @task(execution_timeout=timedelta(minutes=65))
    def run_databricks_pipeline():

        from databricks.sdk import WorkspaceClient

        host = os.environ["DATABRICKS_HOST"]

        if not host.startswith("https://"):
            host = f"https://{host}"

        workspace = WorkspaceClient(
            host=host,
            token=os.environ["DATABRICKS_TOKEN"],
        )

        job_id = int(os.environ["DATABRICKS_JOB_ID"])

        run = workspace.jobs.run_now(
            job_id=job_id
        ).result(
            timeout=timedelta(minutes=60)
        )

        result_state = run.state.result_state

        if (
            result_state is None
            or result_state.value != "SUCCESS"
        ):
            raise RuntimeError(
                f"Databricks Job failed: {result_state}"
            )

        logger.info(
            "Databricks Job completed. Run ID: %s",
            run.run_id,
        )

        return run.run_id

    # =====================================================
    # Task 3: Validate dbt sources
    # =====================================================

    @task
    def validate_dbt_sources():

        run_dbt(
            "test",
            "--select",
            "source:*",
        )

    # =====================================================
    # Task 4: Silver business transformations
    # =====================================================

    @task
    def build_silver_business():

        run_dbt(
            "run",
            "--select",
            "path:models/silver/business",
        )

    # =====================================================
    # Task 5: Gold dimensions
    # =====================================================

    @task
    def build_gold_dimensions():

        run_dbt(
            "run",
            "--select",
            "path:models/gold/dimensions",
        )

    # =====================================================
    # Task 6: Gold facts
    # =====================================================

    @task
    def build_gold_facts():

        run_dbt(
            "run",
            "--select",
            "path:models/gold/facts",
        )

    # =====================================================
    # Task 7: Complete data quality validation
    # =====================================================

    @task
    def validate_data_quality():

        run_dbt("test")

    # =====================================================
    # Task 8: Validate and publish dashboard to Amazon S3
    # =====================================================

    @task(execution_timeout=timedelta(minutes=15))
    def publish_dashboard_data(ingestion_result):

        if not Path(PUBLISHER_PYTHON).is_file():
            raise RuntimeError(
                "Publisher Python environment missing"
            )

        expected_snapshots = ingestion_result[
            "expected_snapshots"
        ]

        if set(expected_snapshots) != set(
            FACT_DATASET_MAPPING
        ):
            raise RuntimeError(
                "Incomplete dashboard snapshot manifest"
            )

        logger.info(
            "Starting automated dashboard publication"
        )

        with tempfile.TemporaryDirectory(
            prefix="crypto_dashboard_"
        ) as temp_dir:

            manifest_path = (
                Path(temp_dir) / "expected_snapshots.json"
            )

            manifest_path.write_text(
                json.dumps(
                    expected_snapshots,
                    allow_nan=False,
                ),
                encoding="utf-8",
            )

            command = [
                PUBLISHER_PYTHON,
                "-m",
                "dashboard.backend.publish_data",
                "--automated",
                "--upload",
                "--no-local",
                "--minimum-ingestion-time",
                ingestion_result["ingestion_started_at"],
                "--expected-snapshots-file",
                str(manifest_path),
            ]

            subprocess.run(
                command,
                cwd="/opt/airflow",
                check=True,
            )

        logger.info(
            "Dashboard validation and S3 publication "
            "completed successfully"
        )

        return {
            "status": "SUCCESS",
            "mode": "S3_PUBLICATION",
            "validated_datasets": len(expected_snapshots),
        }

    # =====================================================
    # Task dependencies
    # =====================================================

    ingestion = ingest_crypto_data()

    quality_validation = validate_data_quality()

    publisher = publish_dashboard_data(ingestion)

    (
        ingestion
        >> run_databricks_pipeline()
        >> validate_dbt_sources()
        >> build_silver_business()
        >> build_gold_dimensions()
        >> build_gold_facts()
        >> quality_validation
        >> publisher
    )


crypto_pipeline()