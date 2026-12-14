{{ config(unique_key='trending_snapshot_id') }}

select
    sha2(concat_ws('|', source_file, coin_id), 256)
        as trending_snapshot_id,

    coin_id,
    cast(date_format(snapshot_date, 'yyyyMMdd') as int) as date_key,

    market_cap_rank,
    trending_rank,
    score,
    price_btc,
    price_usd,
    price_change_percentage_24h,
    market_cap_usd,
    total_volume_usd,
    market_turnover_percentage,
    trending_classification,
    market_momentum,
    snapshot_date,
    ingested_at,
    source_file

from {{ ref('int_trending') }}
