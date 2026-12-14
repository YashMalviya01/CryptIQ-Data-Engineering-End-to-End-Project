import json
from datetime import datetime, timezone

import pandas as pd

from dashboard.backend.config import (
    GOLD_TABLES,
    MAX_HISTORY_DAYS,
    MAX_GLOBAL_HISTORY_SNAPSHOTS,
    DASHBOARD_SCHEMA_VERSION,
)

from dashboard.backend.utils.delta_reader import (
    read_gold_table,
)

from dashboard.backend.utils.snapshot_validator import (
    latest_snapshot,
    validate_gold_tables,
)

from dashboard.backend.utils.public_fields import (
    public_records,
)


# =========================================================
# 1. Load Gold tables
# =========================================================

def load_gold_tables() -> dict:

    tables = {}

    for table_name in GOLD_TABLES:

        print(f"Reading {table_name}...")

        df = read_gold_table(table_name)

        if df.empty:
            raise ValueError(
                f"Empty Gold table: {table_name}"
            )

        tables[table_name] = df

        print(f"Loaded {len(df):,} records")

    return tables


# =========================================================
# 2. JSON-safe serialization
# =========================================================

def to_records(df: pd.DataFrame) -> list:

    return json.loads(
        df.to_json(
            orient="records",
            date_format="iso",
            double_precision=15,
        )
    )


# =========================================================
# 3. Market overview
# =========================================================

def build_market_overview(tables: dict) -> dict:

    global_market = latest_snapshot(
        tables["fact_global_market"]
    )

    market = latest_snapshot(
        tables["fact_coin_market"]
    )

    # Limit global market history
    global_history = tables[
        "fact_global_market"
    ].copy()

    global_history["ingested_at"] = pd.to_datetime(
        global_history["ingested_at"],
        utc=True,
        errors="raise",
    )

    global_history = (
        global_history
        .sort_values("ingested_at")
        .tail(MAX_GLOBAL_HISTORY_SNAPSHOTS)
    )

    momentum = (
        market["market_momentum"]
        .value_counts(dropna=False)
        .rename_axis("momentum")
        .reset_index(name="count")
    )

    return {
        "global_metrics": public_records(
            global_market,
            "global",
        )[0],

        "global_history": public_records(
            global_history,
            "global",
        ),

        "tracked_market_coins": len(market),

        "known_coin_metadata": len(
            tables["dim_coins"]
        ),

        "momentum_distribution": to_records(
            momentum
        ),
    }


# =========================================================
# 4. Coin explorer
# =========================================================

def build_coin_explorer(tables: dict) -> dict:

    market = latest_snapshot(
        tables["fact_coin_market"]
    )

    coins = tables["dim_coins"][
        [
            "coin_id",
            "symbol",
            "coin_name",
            "image_url",
        ]
    ]

    market = market.merge(
        coins,
        on="coin_id",
        how="left",
        validate="many_to_one",
    )

    market = market.sort_values(
        "market_cap_rank",
        na_position="last",
    )

    return {
        "total_coins": len(market),

        "coins": public_records(
            market,
            "market",
        ),
    }


# =========================================================
# 5. Market analytics
# =========================================================

def build_market_analytics(tables: dict) -> dict:

    market = latest_snapshot(
        tables["fact_coin_market"]
    )

    market = market.merge(
        tables["dim_coins"][
            [
                "coin_id",
                "symbol",
                "coin_name",
                "image_url",
            ]
        ],
        on="coin_id",
        how="left",
        validate="many_to_one",
    )

    change_column = "price_change_percentage_24h"

    # Top gainers
    gainers = market[
        market[change_column] > 0
    ].nlargest(
        10,
        change_column,
    )

    # Top losers
    losers = market[
        market[change_column] < 0
    ].nsmallest(
        10,
        change_column,
    )

    # Most traded cryptocurrencies
    most_traded = market.nlargest(
        10,
        "total_volume_usd",
    )

    # Largest cryptocurrencies by market cap
    largest_market_cap = market.nlargest(
        10,
        "market_cap_usd",
    )

    # Highest market turnover
    highest_turnover = market.nlargest(
        10,
        "market_turnover_percentage",
    )

    # Historical daily performance
    daily_history = tables[
        "fact_daily_coin_performance"
    ].merge(
        tables["dim_coins"][
            [
                "coin_id",
                "symbol",
                "coin_name",
            ]
        ],
        on="coin_id",
        how="left",
        validate="many_to_one",
    )

    # Normalize snapshot dates for history filtering
    history_dates = pd.to_datetime(
        daily_history["snapshot_date"],
        utc=True,
        errors="raise",
    )

    if history_dates.isna().any():
        raise ValueError(
            "Daily history contains missing snapshot dates"
        )

    latest_date = (
        history_dates
        .max()
        .normalize()
    )

    cutoff_date = latest_date - pd.Timedelta(
        days=MAX_HISTORY_DAYS - 1
    )

    # Retain only the configured history window
    daily_history = daily_history.loc[
        history_dates >= cutoff_date
    ].copy()

    daily_history = daily_history.sort_values(
        [
            "coin_id",
            "snapshot_date",
        ]
    )

    return {
        "top_gainers": public_records(
            gainers,
            "market",
        ),

        "top_losers": public_records(
            losers,
            "market",
        ),

        "most_traded": public_records(
            most_traded,
            "market",
        ),

        "largest_market_cap": public_records(
            largest_market_cap,
            "market",
        ),

        "highest_turnover": public_records(
            highest_turnover,
            "market",
        ),

        "daily_history": public_records(
            daily_history,
            "daily",
        ),

        "history_days": int(
            daily_history["snapshot_date"].nunique()
        ),
    }


# =========================================================
# 6. Category intelligence
# =========================================================

def build_category_intelligence(
    tables: dict,
) -> dict:

    categories = latest_snapshot(
        tables["fact_category_performance"]
    )

    categories = categories.merge(
        tables["dim_categories"][
            [
                "category_id",
                "category_name",
                "description",
            ]
        ],
        on="category_id",
        how="left",
        validate="many_to_one",
    )

    categories = categories.sort_values(
        "market_cap_usd",
        ascending=False,
        na_position="last",
    )

    performance = (
        categories["category_performance"]
        .value_counts(dropna=False)
        .rename_axis("performance")
        .reset_index(name="count")
    )

    change_column = (
        "market_cap_change_percentage_24h"
    )

    return {
        "total_categories": len(categories),

        "categories": public_records(
            categories,
            "category",
        ),

        "top_by_market_cap": public_records(
            categories.head(10),
            "category",
        ),

        "top_by_volume": public_records(
            categories.nlargest(
                10,
                "volume_24h_usd",
            ),
            "category",
        ),

        "top_growing": public_records(
            categories[
                categories[change_column] > 0
            ].nlargest(
                10,
                change_column,
            ),
            "category",
        ),

        "top_declining": public_records(
            categories[
                categories[change_column] < 0
            ].nsmallest(
                10,
                change_column,
            ),
            "category",
        ),

        "performance_distribution": to_records(
            performance
        ),
    }


# =========================================================
# 7. Exchange intelligence
# =========================================================

def build_exchange_intelligence(
    tables: dict,
) -> dict:

    exchanges = latest_snapshot(
        tables["fact_exchange_volume"]
    )

    exchanges = exchanges.merge(
        tables["dim_exchanges"][
            [
                "exchange_id",
                "exchange_name",
                "year_established",
                "country",
                "website_url",
                "image_url",
            ]
        ],
        on="exchange_id",
        how="left",
        validate="many_to_one",
    )

    exchanges = exchanges.sort_values(
        "trust_score_rank",
        na_position="last",
    )

    trust_distribution = (
        exchanges["trust_classification"]
        .value_counts(dropna=False)
        .rename_axis("classification")
        .reset_index(name="count")
    )

    country_distribution = (
        exchanges["country"]
        .fillna("Unknown")
        .replace("", "Unknown")
        .value_counts()
        .rename_axis("country")
        .reset_index(name="count")
    )

    return {
        "total_exchanges": len(exchanges),

        "exchanges": public_records(
            exchanges,
            "exchange",
        ),

        "top_by_volume_btc": public_records(
            exchanges.nlargest(
                10,
                "trade_volume_24h_btc",
            ),
            "exchange",
        ),

        "top_by_trust": public_records(
            exchanges.head(10),
            "exchange",
        ),

        "trust_distribution": to_records(
            trust_distribution
        ),

        "country_distribution": to_records(
            country_distribution
        ),
    }


# =========================================================
# 8. Trending cryptocurrencies
# =========================================================

def build_trending_coins(tables: dict) -> dict:

    trending = latest_snapshot(
        tables["fact_trending_coins"]
    )

    trending = trending.merge(
        tables["dim_coins"][
            [
                "coin_id",
                "symbol",
                "coin_name",
                "image_url",
            ]
        ],
        on="coin_id",
        how="left",
        validate="many_to_one",
    )

    trending = trending.sort_values(
        "trending_rank"
    )

    return {
        "total_trending": len(trending),

        "coins": public_records(
            trending,
            "trending",
        ),
    }


# =========================================================
# 9. Pipeline monitoring
# =========================================================

def build_pipeline_monitoring(
    tables: dict,
) -> dict:

    table_statistics = []
    dataset_freshness = []

    for table_name, df in tables.items():

        table_statistics.append(
            {
                "table_name": table_name,

                "table_type": (
                    "Dimension"
                    if table_name.startswith("dim_")
                    else "Fact"
                ),

                "record_count": len(df),

                "column_count": len(df.columns),

                "read_status": "SUCCESS",
            }
        )

        if "ingested_at" in df.columns:

            latest = latest_snapshot(df)

            dataset_freshness.append(
                {
                    "table_name": table_name,

                    "latest_ingestion": (
                        latest["ingested_at"]
                        .max()
                        .isoformat()
                    ),

                    "latest_snapshot_records": len(
                        latest
                    ),

                    "historical_snapshots": int(
                        df["source_file"].nunique()
                    ),
                }
            )

    return {
        "total_tables": len(tables),

        "dimension_tables": sum(
            name.startswith("dim_")
            for name in tables
        ),

        "fact_tables": sum(
            name.startswith("fact_")
            for name in tables
        ),

        "total_records": sum(
            len(df)
            for df in tables.values()
        ),

        "extraction_status": "SUCCESS",

        "table_statistics": table_statistics,

        "dataset_freshness": dataset_freshness,
    }


# =========================================================
# 10. Master dashboard extraction
# =========================================================

def extract_dashboard_data(
    minimum_ingestion_time=None,
    expected_snapshots=None,
) -> dict:

    print(
        "\nStarting dashboard data extraction...\n"
    )

    # -----------------------------------------------------
    # Load all Gold tables
    # -----------------------------------------------------

    tables = load_gold_tables()

    # -----------------------------------------------------
    # Validate Gold tables and latest snapshots
    # -----------------------------------------------------

    print(
        "\nStarting Gold snapshot validation...\n"
    )

    validation_results = validate_gold_tables(
        tables,
        minimum_ingestion_time=minimum_ingestion_time,
        expected_snapshots=expected_snapshots,
    )

    # -----------------------------------------------------
    # Build dashboard data
    # -----------------------------------------------------

    print(
        "\nBuilding dashboard sections...\n"
    )

    dashboard_data = {

        "metadata": {
            "project": "Crypto Market Intelligence",

            "schema_version": DASHBOARD_SCHEMA_VERSION,

            "data_source": "CoinGecko",

            "storage": "Amazon S3",

            "format": "Delta Lake",

            "reader_engine": "DataFusion",

            "currency": "USD",

            "refresh_mode": "Batch",

            "extracted_at": datetime.now(
                timezone.utc
            ).isoformat(),
        },

        "market_overview": build_market_overview(
            tables
        ),

        "coin_explorer": build_coin_explorer(
            tables
        ),

        "market_analytics": build_market_analytics(
            tables
        ),

        "category_intelligence": (
            build_category_intelligence(tables)
        ),

        "exchange_intelligence": (
            build_exchange_intelligence(tables)
        ),

        "trending_coins": build_trending_coins(
            tables
        ),

        "pipeline_monitoring": (
            build_pipeline_monitoring(tables)
        ),
    }

    # -----------------------------------------------------
    # Attach snapshot validation results
    # -----------------------------------------------------

    dashboard_data["pipeline_monitoring"][
        "snapshot_validation"
    ] = validation_results

    # -----------------------------------------------------
    # Verify strict JSON compatibility
    # -----------------------------------------------------

    json.dumps(
        dashboard_data,
        allow_nan=False,
    )

    print(
        "\nDashboard extraction completed successfully!"
    )

    return dashboard_data


# =========================================================
# 11. Local execution and verification
# =========================================================

if __name__ == "__main__":

    data = extract_dashboard_data()

    print("\n" + "=" * 65)
    print("DASHBOARD EXTRACTION SUMMARY")
    print("=" * 65)

    print(
        "Market coins:",
        data["coin_explorer"]["total_coins"],
    )

    print(
        "Categories:",
        data["category_intelligence"][
            "total_categories"
        ],
    )

    print(
        "Exchanges:",
        data["exchange_intelligence"][
            "total_exchanges"
        ],
    )

    print(
        "Trending coins:",
        data["trending_coins"]["total_trending"],
    )

    print(
        "History days:",
        data["market_analytics"]["history_days"],
    )

    print(
        "Global history snapshots:",
        len(
            data["market_overview"][
                "global_history"
            ]
        ),
    )

    print(
        "Gold tables:",
        data["pipeline_monitoring"][
            "total_tables"
        ],
    )

    print(
        "Total Gold records:",
        data["pipeline_monitoring"][
            "total_records"
        ],
    )

    print(
        "Validated datasets:",
        len(
            data["pipeline_monitoring"][
                "snapshot_validation"
            ]
        ),
    )

    print(
        "Dashboard sections:",
        len(data),
    )

    payload = json.dumps(
        data,
        ensure_ascii=False,
        allow_nan=False,
        separators=(",", ":"),
    ).encode("utf-8")

    print(
        "JSON size:",
        round(len(payload) / 1024, 2),
        "KB",
    )

    print("Dashboard extraction: SUCCESS")

    print("=" * 65)