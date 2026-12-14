{{ config(unique_key='market_snapshot_id') }}

select
    sha2(concat_ws('|', source_file, coin_id), 256)
        as market_snapshot_id,

    coin_id,
    cast(date_format(snapshot_date, 'yyyyMMdd') as int) as date_key,

    price_usd,
    market_cap_usd,
    market_cap_rank,
    fully_diluted_valuation_usd,
    total_volume_usd,
    high_24h_usd,
    low_24h_usd,
    price_change_24h_usd,
    price_change_percentage_1h,
    price_change_percentage_24h,
    price_change_percentage_7d,
    market_cap_change_24h,
    market_cap_change_percentage_24h,
    circulating_supply,
    total_supply,
    max_supply,
    ath_usd,
    ath_change_percentage,
    atl_usd,
    atl_change_percentage,
    price_range_24h_usd,
    price_range_percentage_24h,
    market_turnover_percentage,
    supply_utilization_percentage,
    market_momentum,
    currency,
    last_updated,
    snapshot_date,
    ingested_at,
    source_file

from {{ ref('int_coin_markets') }}
