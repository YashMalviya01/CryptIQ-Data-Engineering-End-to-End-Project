import pandas as pd

from dashboard.backend.config import (
    GOLD_TABLES,
    SNAPSHOT_RULES,
)


# =========================================================
# 1. Select latest complete snapshot candidate
# =========================================================

def latest_snapshot(df: pd.DataFrame) -> pd.DataFrame:

    required_columns = {"ingested_at", "source_file"}

    if not required_columns.issubset(df.columns):
        raise ValueError("Missing snapshot metadata columns")

    if df.empty:
        raise ValueError("Snapshot dataset is empty")

    df = df.copy()

    df["ingested_at"] = pd.to_datetime(
        df["ingested_at"],
        utc=True,
        errors="raise",
    )

    if df["ingested_at"].isna().any():
        raise ValueError("Missing ingestion timestamps")

    if df["source_file"].isna().any() or df["source_file"].astype(str).str.strip().eq("").any():
        raise ValueError("Missing source file identifiers")

    latest_timestamp = df["ingested_at"].max()

    latest_files = df.loc[
        df["ingested_at"] == latest_timestamp,
        "source_file",
    ].unique()

    if len(latest_files) != 1:
        raise ValueError(
            "Ambiguous latest snapshot: multiple source files"
        )

    snapshot = df.loc[
        df["source_file"] == latest_files[0]
    ].copy()

    if snapshot["ingested_at"].nunique() != 1:
        raise ValueError(
            "Inconsistent timestamps within snapshot"
        )

    return snapshot


# =========================================================
# 2. Validate unique identifiers
# =========================================================

def validate_unique_keys(
    df: pd.DataFrame,
    keys: list,
    table_name: str,
) -> None:

    missing = set(keys) - set(df.columns)

    if missing:
        raise ValueError(
            f"{table_name}: missing keys {missing}"
        )

    if df[keys].isna().any().any():
        raise ValueError(
            f"{table_name}: null identifiers detected"
        )

    if any(df[key].astype(str).str.strip().eq("").any() for key in keys):
        raise ValueError(f"{table_name}: blank identifiers detected")

    if df.duplicated(subset=keys).any():
        raise ValueError(
            f"{table_name}: duplicate identifiers detected"
        )


# =========================================================
# 3. Validate ingestion freshness
# =========================================================

def validate_freshness(
    snapshot: pd.DataFrame,
    table_name: str,
    minimum_ingestion_time=None,
) -> None:

    latest_ingestion = snapshot["ingested_at"].max()

    if latest_ingestion > pd.Timestamp.now(tz="UTC"):
        raise ValueError(
            f"{table_name}: future ingestion timestamp"
        )

    if minimum_ingestion_time is None:
        return

    minimum_timestamp = pd.to_datetime(
        minimum_ingestion_time,
        utc=True,
        errors="raise",
    )

    if pd.isna(minimum_timestamp):
        raise ValueError("Invalid minimum ingestion time")

    if latest_ingestion < minimum_timestamp:
        raise ValueError(
            f"{table_name}: stale snapshot detected"
        )


# =========================================================
# 4. Validate individual dataset snapshots
# =========================================================

def validate_snapshot(
    table_name: str,
    df: pd.DataFrame,
    minimum_ingestion_time=None,
    expected_source_file=None,
    expected_record_count=None,
    expected_ingested_at=None,
) -> dict:

    if table_name not in SNAPSHOT_RULES:
        raise ValueError(
            f"No snapshot rules for {table_name}"
        )

    rules = SNAPSHOT_RULES[table_name]

    snapshot = latest_snapshot(df)

    validate_unique_keys(
        snapshot,
        [rules["unique_key"]],
        table_name,
    )

    expected_count = rules["expected_count"]

    if expected_count is not None:
        if len(snapshot) != expected_count:
            raise ValueError(
                f"{table_name}: expected "
                f"{expected_count} records, "
                f"received {len(snapshot)}"
            )

    if expected_record_count is not None:
        if len(snapshot) != expected_record_count:
            raise ValueError(
                f"{table_name}: ingestion count mismatch"
            )

    if expected_source_file is not None:
        if snapshot["source_file"].iloc[0] != expected_source_file:
            raise ValueError(
                f"{table_name}: unexpected source file"
            )

    validate_freshness(
        snapshot,
        table_name,
        minimum_ingestion_time,
    )

    if expected_ingested_at is not None:
        expected_time = pd.to_datetime(expected_ingested_at, utc=True, errors="raise")
        actual_time = snapshot["ingested_at"].max()
        if pd.isna(expected_time) or abs(actual_time - expected_time) >= pd.Timedelta(milliseconds=1):
            raise ValueError(f"{table_name}: manifest timestamp mismatch")

    return {
        "table_name": table_name,
        "record_count": len(snapshot),
        "latest_ingestion": (
            snapshot["ingested_at"].max().isoformat()
        ),
        "status": "SUCCESS",
    }


# =========================================================
# 5. Validate all Gold tables
# =========================================================

def validate_gold_tables(
    tables: dict,
    minimum_ingestion_time=None,
    expected_snapshots=None,
) -> list:

    missing_tables = set(GOLD_TABLES) - set(tables)

    if missing_tables:
        raise ValueError(
            f"Missing Gold tables: {missing_tables}"
        )

    for table_name in GOLD_TABLES:
        if tables[table_name].empty:
            raise ValueError(
                f"Empty Gold table: {table_name}"
            )

    dimension_keys = {
        "dim_coins": ["coin_id"],
        "dim_categories": ["category_id"],
        "dim_exchanges": ["exchange_id"],
        "dim_date": ["date_key"],
    }

    for table_name, keys in dimension_keys.items():
        validate_unique_keys(
            tables[table_name],
            keys,
            table_name,
        )

    validate_unique_keys(
        tables["fact_daily_coin_performance"],
        ["coin_id", "snapshot_date"],
        "fact_daily_coin_performance",
    )

    if expected_snapshots is not None:
        missing = set(SNAPSHOT_RULES) - set(expected_snapshots)

        if missing or set(expected_snapshots) != set(SNAPSHOT_RULES):
            raise ValueError("Invalid expected snapshot table set")

    results = []

    for table_name in SNAPSHOT_RULES:

        expected = (
            expected_snapshots[table_name]
            if expected_snapshots is not None
            else {}
        )

        if expected_snapshots is not None:
            if not expected.get("source_file"):
                raise ValueError(
                    f"{table_name}: missing expected source file"
                )

            if not expected.get("ingested_at"):
                raise ValueError(f"{table_name}: missing expected ingestion timestamp")

            if type(expected.get("record_count")) is not int or expected["record_count"] <= 0:
                raise ValueError(
                    f"{table_name}: missing expected record count"
                )

        result = validate_snapshot(
            table_name,
            tables[table_name],
            minimum_ingestion_time,
            expected_source_file=expected.get("source_file"),
            expected_record_count=expected.get("record_count"),
            expected_ingested_at=expected.get("ingested_at"),
        )

        results.append(result)

        print(
            f"{table_name}: "
            f"{result['record_count']:,} records — PASS"
        )

    print("Dimension key validation: PASS")
    print("Daily performance key validation: PASS")
    print("Gold snapshot validation: SUCCESS")

    return results
