import json

import pandas as pd


# =========================================================
# 1. Public market fields
# =========================================================

MARKET_FIELDS = (
    "market_snapshot_id",
    "coin_id",
    "date_key",
    "symbol",
    "coin_name",
    "image_url",
    "price_usd",
    "market_cap_usd",
    "market_cap_rank",
    "fully_diluted_valuation_usd",
    "total_volume_usd",
    "high_24h_usd",
    "low_24h_usd",
    "price_change_24h_usd",
    "price_change_percentage_1h",
    "price_change_percentage_24h",
    "price_change_percentage_7d",
    "market_cap_change_24h",
    "market_cap_change_percentage_24h",
    "circulating_supply",
    "total_supply",
    "max_supply",
    "ath_usd",
    "ath_change_percentage",
    "atl_usd",
    "atl_change_percentage",
    "price_range_24h_usd",
    "price_range_percentage_24h",
    "market_turnover_percentage",
    "supply_utilization_percentage",
    "market_momentum",
    "currency",
    "last_updated",
    "snapshot_date",
    "ingested_at",
)


# =========================================================
# 2. Public global market fields
# =========================================================

GLOBAL_FIELDS = (
    "global_snapshot_id",
    "date_key",
    "active_cryptocurrencies",
    "upcoming_icos",
    "ongoing_icos",
    "ended_icos",
    "markets",
    "total_market_cap_usd",
    "total_volume_usd",
    "btc_dominance",
    "eth_dominance",
    "btc_eth_combined_dominance",
    "other_coins_dominance",
    "market_cap_change_percentage_24h_usd",
    "global_market_turnover_percentage",
    "global_market_momentum",
    "updated_at",
    "snapshot_date",
    "ingested_at",
)


# =========================================================
# 3. Public category fields
# =========================================================

CATEGORY_FIELDS = (
    "category_snapshot_id",
    "category_id",
    "date_key",
    "category_name",
    "description",
    "market_cap_usd",
    "market_cap_change_percentage_24h",
    "volume_24h_usd",
    "category_turnover_percentage",
    "category_performance",
    "top_3_coins_id",
    "updated_at",
    "snapshot_date",
    "ingested_at",
)


# =========================================================
# 4. Public exchange fields
# =========================================================

EXCHANGE_FIELDS = (
    "exchange_snapshot_id",
    "exchange_id",
    "date_key",
    "exchange_name",
    "year_established",
    "country",
    "website_url",
    "image_url",
    "trust_score",
    "trust_score_rank",
    "trade_volume_24h_btc",
    "exchange_age_years",
    "trust_classification",
    "snapshot_date",
    "ingested_at",
)


# =========================================================
# 5. Public trending fields
# =========================================================

TRENDING_FIELDS = (
    "trending_snapshot_id",
    "coin_id",
    "date_key",
    "symbol",
    "coin_name",
    "image_url",
    "market_cap_rank",
    "trending_rank",
    "score",
    "price_btc",
    "price_usd",
    "price_change_percentage_24h",
    "market_cap_usd",
    "total_volume_usd",
    "market_turnover_percentage",
    "trending_classification",
    "market_momentum",
    "snapshot_date",
    "ingested_at",
)


# =========================================================
# 6. Public daily performance fields
# =========================================================

DAILY_FIELDS = (
    "daily_coin_id",
    "coin_id",
    "date_key",
    "symbol",
    "coin_name",
    "snapshot_date",
    "latest_price_usd",
    "observed_min_price_usd",
    "observed_max_price_usd",
    "observed_avg_price_usd",
    "snapshot_count",
    "market_cap_usd",
    "market_cap_rank",
    "total_volume_usd",
    "price_change_percentage_24h",
    "price_change_percentage_7d",
    "market_turnover_percentage",
    "market_momentum",
    "last_observed_at",
)


# =========================================================
# 7. Dataset-specific allowlists
# =========================================================

PUBLIC_FIELD_ALLOWLISTS = {
    "market": MARKET_FIELDS,
    "global": GLOBAL_FIELDS,
    "category": CATEGORY_FIELDS,
    "exchange": EXCHANGE_FIELDS,
    "trending": TRENDING_FIELDS,
    "daily": DAILY_FIELDS,
}


# =========================================================
# 8. Safe public serialization
# =========================================================

def public_records(
    df: pd.DataFrame,
    dataset: str,
) -> list:

    if dataset not in PUBLIC_FIELD_ALLOWLISTS:
        raise ValueError(
            f"Unknown public dataset: {dataset}"
        )

    allowed_fields = PUBLIC_FIELD_ALLOWLISTS[dataset]

    missing_fields = set(allowed_fields) - set(df.columns)

    if missing_fields:
        raise ValueError(
            f"{dataset}: missing public fields "
            f"{sorted(missing_fields)}"
        )

    public_df = df.loc[:, list(allowed_fields)].copy()

    return json.loads(
        public_df.to_json(
            orient="records",
            date_format="iso",
            double_precision=15,
        )
    )