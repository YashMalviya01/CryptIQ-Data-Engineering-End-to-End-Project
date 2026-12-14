{{ config(unique_key='category_snapshot_id') }}

select
    sha2(concat_ws('|', source_file, category_id), 256)
        as category_snapshot_id,

    category_id,
    cast(date_format(snapshot_date, 'yyyyMMdd') as int) as date_key,

    market_cap_usd,
    market_cap_change_percentage_24h,
    volume_24h_usd,
    category_turnover_percentage,
    category_performance,
    top_3_coins_id,
    updated_at,
    snapshot_date,
    ingested_at,
    source_file

from {{ ref('int_categories') }}
