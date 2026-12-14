with source_data as (

    select *
    from {{ source('silver', 'trending') }}

)

select
    coin_id,
    coingecko_numeric_id,
    name,
    symbol,
    slug,
    market_cap_rank,
    trending_rank,
    score,
    price_btc,
    price_usd,
    price_change_percentage_24h,
    market_cap_usd,
    total_volume_usd,
    large as image_url,
    sparkline_url,
    snapshot_date,
    ingested_at,
    source_file

from source_data