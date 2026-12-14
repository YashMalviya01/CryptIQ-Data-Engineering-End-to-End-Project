import json
import os
import tempfile

from botocore.exceptions import ClientError
from pathlib import Path
from datetime import datetime, timezone

from dashboard.backend.config import (
    S3_BUCKET,
    DASHBOARD_OBJECT_KEY,
    LOCAL_DASHBOARD_PATH,
    DASHBOARD_SCHEMA_VERSION,
    MAX_PAYLOAD_BYTES,
    MAX_HISTORY_DAYS,
    MAX_GLOBAL_HISTORY_SNAPSHOTS,
    EXPECTED_MARKET_COINS,
    EXPECTED_EXCHANGES,
    EXPECTED_GOLD_TABLES,
    REQUIRED_DASHBOARD_SECTIONS,
    SNAPSHOT_RULES,
    GOLD_TABLES,
)

from dashboard.backend.utils.aws_session import (
    create_aws_session,
    verify_aws_identity,
)

from dashboard.backend.extract_data import (
    extract_dashboard_data,
)


# =========================================================
# 1. Validate dataset records
# =========================================================

def validate_dataset(
    records: list,
    unique_key: str,
    dataset_name: str,
    expected_count=None,
) -> None:

    if not isinstance(records, list) or not records:
        raise ValueError(
            f"{dataset_name}: empty or invalid dataset"
        )

    if expected_count is not None:
        if len(records) != expected_count:
            raise ValueError(
                f"{dataset_name}: expected "
                f"{expected_count} records, "
                f"received {len(records)}"
            )

    identifiers = []

    for record in records:

        if not isinstance(record, dict):
            raise ValueError(
                f"{dataset_name}: invalid record"
            )

        identifier = record.get(unique_key)

        if identifier is None or (isinstance(identifier, str) and not identifier.strip()):
            raise ValueError(
                f"{dataset_name}: missing identifier"
            )

        identifiers.append(identifier)

    if len(identifiers) != len(set(identifiers)):
        raise ValueError(
            f"{dataset_name}: duplicate identifiers"
        )

    print(
        f"{dataset_name}: "
        f"{len(records):,} records — PASS"
    )


# =========================================================
# 2. Validate complete dashboard data
# =========================================================

def validate_dashboard_data(data: dict) -> None:

    if not isinstance(data, dict):
        raise ValueError("Invalid dashboard payload")

    missing_sections = (
        set(REQUIRED_DASHBOARD_SECTIONS) - set(data)
    )

    if missing_sections:
        raise ValueError(
            f"Missing dashboard sections: "
            f"{sorted(missing_sections)}"
        )

    # -----------------------------------------------------
    # Metadata validation
    # -----------------------------------------------------

    metadata = data["metadata"]

    if metadata.get("schema_version") != DASHBOARD_SCHEMA_VERSION:
        raise ValueError(
            "Unsupported dashboard schema version"
        )

    if metadata.get("data_source") != "CoinGecko":
        raise ValueError(
            "Unexpected dashboard data source"
        )

    # -----------------------------------------------------
    # Market overview validation
    # -----------------------------------------------------

    overview = data["market_overview"]

    if not isinstance(
        overview.get("global_metrics"), dict
    ) or not overview["global_metrics"]:
        raise ValueError(
            "Missing global market metrics"
        )

    if overview["tracked_market_coins"] != EXPECTED_MARKET_COINS:
        raise ValueError(
            "Invalid tracked market coin count"
        )

    global_history = overview["global_history"]

    if not global_history:
        raise ValueError(
            "Global market history is empty"
        )

    if len(global_history) > MAX_GLOBAL_HISTORY_SNAPSHOTS:
        raise ValueError(
            "Global market history limit exceeded"
        )

    # -----------------------------------------------------
    # Coin explorer validation
    # -----------------------------------------------------

    coin_explorer = data["coin_explorer"]

    validate_dataset(
        coin_explorer["coins"],
        unique_key="coin_id",
        dataset_name="Coin market",
        expected_count=EXPECTED_MARKET_COINS,
    )

    if coin_explorer["total_coins"] != len(
        coin_explorer["coins"]
    ):
        raise ValueError(
            "Coin explorer count mismatch"
        )

    # -----------------------------------------------------
    # Category validation
    # -----------------------------------------------------

    categories = data["category_intelligence"]

    validate_dataset(
        categories["categories"],
        unique_key="category_id",
        dataset_name="Categories",
    )

    if categories["total_categories"] != len(
        categories["categories"]
    ):
        raise ValueError(
            "Category count mismatch"
        )

    # -----------------------------------------------------
    # Exchange validation
    # -----------------------------------------------------

    exchanges = data["exchange_intelligence"]

    validate_dataset(
        exchanges["exchanges"],
        unique_key="exchange_id",
        dataset_name="Exchanges",
        expected_count=EXPECTED_EXCHANGES,
    )

    if exchanges["total_exchanges"] != len(
        exchanges["exchanges"]
    ):
        raise ValueError(
            "Exchange count mismatch"
        )

    # -----------------------------------------------------
    # Trending coin validation
    # -----------------------------------------------------

    trending = data["trending_coins"]

    validate_dataset(
        trending["coins"],
        unique_key="coin_id",
        dataset_name="Trending coins",
    )

    if trending["total_trending"] != len(
        trending["coins"]
    ):
        raise ValueError(
            "Trending coin count mismatch"
        )

    # -----------------------------------------------------
    # Daily history validation
    # -----------------------------------------------------

    analytics = data["market_analytics"]

    daily_history = analytics["daily_history"]

    if not daily_history:
        raise ValueError(
            "Daily performance history is empty"
        )

    daily_keys = set()
    history_dates = set()

    for record in daily_history:

        coin_id = record.get("coin_id")
        snapshot_date = record.get("snapshot_date")

        if not coin_id or not snapshot_date:
            raise ValueError(
                "Invalid daily history identifier"
            )

        key = (coin_id, snapshot_date)

        if key in daily_keys:
            raise ValueError(
                "Duplicate daily performance record"
            )

        daily_keys.add(key)
        history_dates.add(snapshot_date)

    if len(history_dates) > MAX_HISTORY_DAYS:
        raise ValueError(
            "Daily history limit exceeded"
        )

    if analytics["history_days"] != len(history_dates):
        raise ValueError(
            "Daily history count mismatch"
        )

    # -----------------------------------------------------
    # Pipeline monitoring validation
    # -----------------------------------------------------

    monitoring = data["pipeline_monitoring"]

    if monitoring["total_tables"] != EXPECTED_GOLD_TABLES:
        raise ValueError(
            "Incomplete Gold table extraction"
        )

    if monitoring["extraction_status"] != "SUCCESS":
        raise ValueError(
            "Dashboard extraction failed"
        )

    table_statistics = monitoring["table_statistics"]

    if len(table_statistics) != EXPECTED_GOLD_TABLES:
        raise ValueError(
            "Incomplete Gold table statistics"
        )

    actual_tables = {
        table["table_name"]
        for table in table_statistics
    }

    if actual_tables != set(GOLD_TABLES):
        raise ValueError(
            "Unexpected Gold table statistics"
        )

    for table in table_statistics:

        if table["read_status"] != "SUCCESS":
            raise ValueError(
                f"Gold table read failed: "
                f"{table['table_name']}"
            )

        if table["record_count"] <= 0:
            raise ValueError(
                f"Empty Gold table: "
                f"{table['table_name']}"
            )

    # -----------------------------------------------------
    # Snapshot validation results
    # -----------------------------------------------------

    snapshot_results = monitoring.get(
        "snapshot_validation", []
    )

    if len(snapshot_results) != len(SNAPSHOT_RULES):
        raise ValueError(
            "Incomplete snapshot validation results"
        )

    validated_tables = {
        result["table_name"]
        for result in snapshot_results
    }

    if validated_tables != set(SNAPSHOT_RULES):
        raise ValueError(
            "Unexpected validated snapshot tables"
        )

    for result in snapshot_results:

        if result["status"] != "SUCCESS":
            raise ValueError(
                f"Snapshot validation failed: "
                f"{result['table_name']}"
            )

    # -----------------------------------------------------
    # Strict JSON compatibility
    # -----------------------------------------------------

    json.dumps(
        data,
        allow_nan=False,
    )

    print("\nDashboard data validation: SUCCESS")


# =========================================================
# 3. Serialize dashboard data
# =========================================================

def serialize_dashboard_data(data: dict) -> bytes:

    payload = json.dumps(
        data,
        ensure_ascii=False,
        allow_nan=False,
        separators=(",", ":"),
    ).encode("utf-8")

    if not payload:
        raise ValueError(
            "Dashboard payload is empty"
        )

    if len(payload) > MAX_PAYLOAD_BYTES:
        raise ValueError(
            f"Dashboard payload exceeds limit: "
            f"{len(payload):,} bytes > "
            f"{MAX_PAYLOAD_BYTES:,} bytes"
        )

    print(
        f"Payload size: "
        f"{len(payload):,} bytes"
    )

    print(
        f"Payload limit: "
        f"{MAX_PAYLOAD_BYTES:,} bytes"
    )

    print(
        f"Payload utilization: "
        f"{len(payload) / MAX_PAYLOAD_BYTES * 100:.2f}%"
    )

    print("Payload validation: SUCCESS")

    return payload


# =========================================================
# 4. Save JSON locally
# =========================================================

def save_local_json(payload: bytes) -> Path:

    output_path = Path(LOCAL_DASHBOARD_PATH)

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    temporary_path = None

    try:

        with tempfile.NamedTemporaryFile(
            mode="wb",
            dir=output_path.parent,
            prefix=".dashboard-",
            suffix=".tmp",
            delete=False,
        ) as temporary_file:

            temporary_path = Path(
                temporary_file.name
            )

            temporary_file.write(payload)

            temporary_file.flush()

            os.fsync(
                temporary_file.fileno()
            )

        os.replace(
            temporary_path,
            output_path,
        )

    finally:

        if temporary_path is not None:
            temporary_path.unlink(
                missing_ok=True
            )

    print(
        f"Local JSON saved: {output_path}"
    )

    return output_path


# =========================================================
# 5. Publish dashboard JSON to Amazon S3
# =========================================================

def snapshot_versions(data):
    rows = data["pipeline_monitoring"]["dataset_freshness"]
    versions = {}
    for row in rows:
        name = row["table_name"]
        if name in versions:
            raise ValueError("Duplicate freshness entry")
        timestamp = datetime.fromisoformat(row["latest_ingestion"].replace("Z", "+00:00"))
        if timestamp.tzinfo is None or timestamp > datetime.now(timezone.utc):
            raise ValueError("Invalid snapshot freshness timestamp")
        versions[name] = timestamp
    if set(versions) != set(SNAPSHOT_RULES):
        raise ValueError("Incomplete snapshot freshness metadata")
    return versions


def publication_condition(s3, payload):
    incoming = snapshot_versions(json.loads(payload))
    try:
        current = s3.get_object(Bucket=S3_BUCKET, Key=DASHBOARD_OBJECT_KEY)
    except ClientError as error:
        if error.response["Error"]["Code"] in {"NoSuchKey", "404"}:
            return {"IfNoneMatch": "*"}
        raise
    with current["Body"] as body:
        previous = snapshot_versions(json.loads(body.read(MAX_PAYLOAD_BYTES + 1)))
    if any(incoming[name] < previous[name] for name in previous):
        raise ValueError("Refusing stale dashboard overwrite")
    return {"IfMatch": current["ETag"]}


def publish_to_s3(payload: bytes) -> dict:

    if not payload or len(payload) > MAX_PAYLOAD_BYTES:
        raise ValueError(
            "Invalid S3 publication payload"
        )

    session = create_aws_session()

    s3 = session.client("s3")

    published_at = datetime.now(
        timezone.utc
    ).isoformat()

    condition = publication_condition(s3, payload)

    response = s3.put_object(
        **condition,
        Bucket=S3_BUCKET,
        Key=DASHBOARD_OBJECT_KEY,
        Body=payload,
        ContentType="application/json",
        CacheControl="no-cache",
        ServerSideEncryption="AES256",
        Metadata={
            "published-at": published_at,
            "schema-version": DASHBOARD_SCHEMA_VERSION,
            "data-source": "coingecko",
        },
    )

    status_code = response[
        "ResponseMetadata"
    ]["HTTPStatusCode"]

    if status_code != 200:
        raise RuntimeError(
            f"S3 publication failed: {status_code}"
        )

    print(
        "Dashboard successfully published to S3!"
    )

    return {
        "status": "SUCCESS",
        "bucket": S3_BUCKET,
        "object_key": DASHBOARD_OBJECT_KEY,
        "published_at": published_at,
        "size_bytes": len(payload),
        "etag": response.get("ETag"),
    }


# =========================================================
# 6. Master publication function
# =========================================================

def publish_dashboard(
    upload: bool = False,
    save_local: bool = True,
    minimum_ingestion_time=None,
    expected_snapshots=None,
    automated: bool = False,
) -> dict:

    # Automated publication must provide current-run
    # ingestion metadata.

    if upload and not automated:
        raise ValueError("S3 uploads require automated current-run metadata")

    if automated:

        if minimum_ingestion_time is None:
            raise ValueError(
                "Automated publication requires "
                "minimum ingestion time"
            )

        if expected_snapshots is None:
            raise ValueError(
                "Automated publication requires "
                "expected snapshot metadata"
            )

    # -----------------------------------------------------
    # Verify publisher AWS identity
    # -----------------------------------------------------

    identity = verify_aws_identity()

    print(
        f"Publisher identity: {identity['arn']}"
    )

    print(
        f"Execution environment: "
        f"{identity['environment']}"
    )

    # -----------------------------------------------------
    # Extract and validate Gold data
    # -----------------------------------------------------

    data = extract_dashboard_data(
        minimum_ingestion_time=minimum_ingestion_time,
        expected_snapshots=expected_snapshots,
    )

    validate_dashboard_data(data)

    # -----------------------------------------------------
    # Serialize and enforce payload limit
    # -----------------------------------------------------

    payload = serialize_dashboard_data(data)

    # -----------------------------------------------------
    # Build publication summary
    # -----------------------------------------------------

    result = {
        "status": "SUCCESS",
        "environment": identity["environment"],
        "automated": automated,
        "local_path": None,
        "size_bytes": len(payload),
        "payload_limit_bytes": MAX_PAYLOAD_BYTES,
        "payload_utilization_percentage": round(
            len(payload) / MAX_PAYLOAD_BYTES * 100,
            2,
        ),
        "uploaded_to_s3": False,
        "market_coins": data[
            "coin_explorer"
        ]["total_coins"],
        "categories": data[
            "category_intelligence"
        ]["total_categories"],
        "exchanges": data[
            "exchange_intelligence"
        ]["total_exchanges"],
        "trending_coins": data[
            "trending_coins"
        ]["total_trending"],
        "gold_tables": data[
            "pipeline_monitoring"
        ]["total_tables"],
        "gold_records": data[
            "pipeline_monitoring"
        ]["total_records"],
        "validated_datasets": len(
            data["pipeline_monitoring"][
                "snapshot_validation"
            ]
        ),
    }

    # -----------------------------------------------------
    # Optional local JSON saving
    # -----------------------------------------------------

    if save_local:

        local_path = save_local_json(payload)

        result["local_path"] = str(local_path)

    # -----------------------------------------------------
    # Optional S3 publication
    # -----------------------------------------------------

    if upload:

        result["s3_publication"] = publish_to_s3(
            payload
        )

        result["uploaded_to_s3"] = True

    else:

        print(
            "Dry run completed. "
            "No S3 object was modified."
        )

    return result


# =========================================================
# 7. Command-line execution
# =========================================================

if __name__ == "__main__":

    import argparse

    parser = argparse.ArgumentParser(
        description=(
            "Generate and publish "
            "crypto dashboard data"
        )
    )

    parser.add_argument(
        "--upload",
        action="store_true",
        help="Publish dashboard JSON to Amazon S3",
    )

    parser.add_argument(
        "--no-local",
        action="store_true",
        help="Skip local JSON file creation",
    )

    parser.add_argument(
        "--automated",
        action="store_true",
        help="Require current-run ingestion metadata",
    )

    parser.add_argument(
        "--minimum-ingestion-time",
        type=str,
        default=None,
        help="Minimum accepted UTC ingestion timestamp",
    )

    parser.add_argument(
        "--expected-snapshots-file",
        type=Path,
        default=None,
        help="JSON file containing expected snapshot metadata",
    )

    args = parser.parse_args()

    expected_snapshots = None

    if args.expected_snapshots_file is not None:

        expected_snapshots = json.loads(
            args.expected_snapshots_file.read_text(
                encoding="utf-8"
            )
        )

    result = publish_dashboard(
        upload=args.upload,
        save_local=not args.no_local,
        minimum_ingestion_time=(
            args.minimum_ingestion_time
        ),
        expected_snapshots=expected_snapshots,
        automated=args.automated,
    )

    print("\n" + "=" * 65)
    print("DASHBOARD PUBLICATION SUMMARY")
    print("=" * 65)

    print(
        json.dumps(
            result,
            indent=4,
        )
    )

    print("=" * 65)
