from pathlib import Path

# =========================================================
# AWS configuration
# =========================================================

AWS_PROFILE = "crypto-dashboard"
AWS_REGION = "ap-southeast-2"

S3_BUCKET = "crypto-market-intelligence-yash"

GOLD_PATH = f"s3://{S3_BUCKET}/gold"
DASHBOARD_PREFIX = "dashboard"


# =========================================================
# Gold layer tables
# =========================================================

GOLD_TABLES = [
    "dim_coins",
    "dim_categories",
    "dim_exchanges",
    "dim_date",
    "fact_coin_market",
    "fact_global_market",
    "fact_category_performance",
    "fact_exchange_volume",
    "fact_trending_coins",
    "fact_daily_coin_performance",
]


# =========================================================
# Dashboard publication configuration
# =========================================================

DASHBOARD_OBJECT_KEY = "dashboard/serving/latest.json"

LOCAL_DASHBOARD_PATH = "data/processed/dashboard/latest.json"

DASHBOARD_SCHEMA_VERSION = "1.0.0"

MAX_PAYLOAD_BYTES = 4_000_000

MAX_HISTORY_DAYS = 7

MAX_GLOBAL_HISTORY_SNAPSHOTS = 168


# =========================================================
# Airflow publisher configuration
# =========================================================

PUBLISHER_CREDENTIALS_PATH = Path(
    "/opt/airflow/publisher/.env"
)

PUBLISHER_ENVIRONMENT_PATH = Path(
    "/opt/airflow/publisher/.venv"
)

EXPECTED_PUBLISHER_IAM_USER = "crypto-dashboard-user"


# =========================================================
# Snapshot validation configuration
# =========================================================

EXPECTED_MARKET_COINS = 250

EXPECTED_EXCHANGES = 100

EXPECTED_GLOBAL_RECORDS = 1

EXPECTED_GOLD_TABLES = len(GOLD_TABLES)

SNAPSHOT_RULES = {
    "fact_coin_market": {
        "unique_key": "coin_id",
        "expected_count": EXPECTED_MARKET_COINS,
    },
    "fact_global_market": {
        "unique_key": "global_snapshot_id",
        "expected_count": EXPECTED_GLOBAL_RECORDS,
    },
    "fact_category_performance": {
        "unique_key": "category_id",
        "expected_count": None,
    },
    "fact_exchange_volume": {
        "unique_key": "exchange_id",
        "expected_count": EXPECTED_EXCHANGES,
    },
    "fact_trending_coins": {
        "unique_key": "coin_id",
        "expected_count": None,
    },
}


# =========================================================
# Required dashboard sections
# =========================================================

REQUIRED_DASHBOARD_SECTIONS = (
    "metadata",
    "market_overview",
    "coin_explorer",
    "market_analytics",
    "category_intelligence",
    "exchange_intelligence",
    "trending_coins",
    "pipeline_monitoring",
)