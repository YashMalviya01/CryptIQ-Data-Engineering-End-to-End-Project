with source_data as (

    select *
    from {{ source('silver', 'exchanges') }}

)

select
    exchange_id,
    name as exchange_name,
    year_established,
    country,
    description,
    url as website_url,
    image_url,
    has_trading_incentive,
    trust_score,
    trust_score_rank,
    trade_volume_24h_btc,
    snapshot_date,
    ingested_at,
    source_file

from source_data