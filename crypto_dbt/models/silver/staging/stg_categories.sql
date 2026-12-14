with source_data as (

    select *
    from {{ source('silver', 'categories') }}

)

select
    category_id,
    name as category_name,
    description,
    market_cap as market_cap_usd,
    market_cap_change_percentage_24h,
    volume_24h as volume_24h_usd,
    top_3_coins_id,
    top_3_coins,
    updated_at,
    snapshot_date,
    ingested_at,
    source_file

from source_data