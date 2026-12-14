{{ config(unique_key='global_snapshot_id') }}

select
    sha2(source_file, 256) as global_snapshot_id,

    cast(date_format(snapshot_date, 'yyyyMMdd') as int) as date_key,

    active_cryptocurrencies,
    upcoming_icos,
    ongoing_icos,
    ended_icos,
    markets,
    total_market_cap_usd,
    total_volume_usd,
    btc_dominance,
    eth_dominance,
    btc_eth_combined_dominance,
    other_coins_dominance,
    market_cap_change_percentage_24h_usd,
    global_market_turnover_percentage,
    global_market_momentum,
    updated_at,
    snapshot_date,
    ingested_at,
    source_file

from {{ ref('int_global_market') }}
