with metadata as (

    select *
    from {{ ref('int_coin_metadata') }}

),

markets as (

    select
        *,
        row_number() over (
            partition by coin_id
            order by ingested_at desc, source_file desc
        ) as row_num

    from {{ ref('int_coin_markets') }}

),

latest_markets as (

    select *
    from markets
    where row_num = 1

),

trending as (

    select
        *,
        row_number() over (
            partition by coin_id
            order by ingested_at desc, source_file desc
        ) as row_num

    from {{ ref('int_trending') }}

),

latest_trending as (

    select *
    from trending
    where row_num = 1

),

coin_ids as (

    select coin_id from metadata

    union

    select coin_id from latest_markets

    union

    select coin_id from latest_trending

)

select
    ids.coin_id,
    coalesce(md.symbol, mk.symbol, tr.symbol) as symbol,
    coalesce(md.name, mk.name, tr.name) as coin_name,
    coalesce(mk.image_url, tr.image_url) as image_url,
    tr.coingecko_numeric_id,
    greatest(
        md.ingested_at,
        mk.ingested_at,
        tr.ingested_at
    ) as last_observed_at

from coin_ids ids

left join metadata md
    on ids.coin_id = md.coin_id

left join latest_markets mk
    on ids.coin_id = mk.coin_id

left join latest_trending tr
    on ids.coin_id = tr.coin_id
