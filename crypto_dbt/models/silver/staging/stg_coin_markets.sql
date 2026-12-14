with source_data as (

    select *
    from {{ source('silver', 'coin_markets') }}

)

select
    coin_id,
    symbol,
    name,
    image_url,
    current_price as price_usd,
    market_cap as market_cap_usd,
    market_cap_rank,
    fully_diluted_valuation as fully_diluted_valuation_usd,
    total_volume as total_volume_usd,
    high_24h as high_24h_usd,
    low_24h as low_24h_usd,
    price_change_24h as price_change_24h_usd,
    price_change_percentage_1h,
    price_change_percentage_24h,
    price_change_percentage_7d,
    market_cap_change_24h,
    market_cap_change_percentage_24h,
    circulating_supply,
    total_supply,
    max_supply,
    ath as ath_usd,
    ath_change_percentage,
    ath_date,
    atl as atl_usd,
    atl_change_percentage,
    atl_date,
    currency,
    last_updated,
    snapshot_date,
    ingested_at,
    source_file

from source_data