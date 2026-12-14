with source_data as (

    select *
    from {{ source('silver', 'global_market') }}

)

select
    active_cryptocurrencies,
    upcoming_icos,
    ongoing_icos,
    ended_icos,
    markets,
    total_market_cap,
    total_volume,
    market_cap_percentage,
    total_market_cap_usd,
    total_volume_usd,
    btc_dominance,
    eth_dominance,
    market_cap_change_percentage_24h_usd,
    updated_at,
    snapshot_date,
    ingested_at,
    source_file

from source_data