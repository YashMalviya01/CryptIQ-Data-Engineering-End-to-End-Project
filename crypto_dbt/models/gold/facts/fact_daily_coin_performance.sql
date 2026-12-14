{{ config(unique_key='daily_coin_id') }}

with market_data as (

    select *
    from {{ ref('fact_coin_market') }}

),

daily_statistics as (

    select
        coin_id,
        snapshot_date,
        count(*) as snapshot_count,
        min(price_usd) as observed_min_price_usd,
        max(price_usd) as observed_max_price_usd,
        avg(price_usd) as observed_avg_price_usd

    from market_data

    group by
        coin_id,
        snapshot_date

),

ranked_snapshots as (

    select
        *,
        row_number() over (
            partition by coin_id, snapshot_date
            order by ingested_at desc, source_file desc
        ) as row_num

    from market_data

),

latest_daily_snapshot as (

    select *
    from ranked_snapshots
    where row_num = 1

)

select
    sha2(
        concat_ws('|', latest.coin_id, cast(latest.snapshot_date as string)),
        256
    ) as daily_coin_id,

    latest.coin_id,
    latest.date_key,
    latest.snapshot_date,

    latest.price_usd as latest_price_usd,
    stats.observed_min_price_usd,
    stats.observed_max_price_usd,
    stats.observed_avg_price_usd,
    stats.snapshot_count,

    latest.market_cap_usd,
    latest.market_cap_rank,
    latest.total_volume_usd,
    latest.price_change_percentage_24h,
    latest.price_change_percentage_7d,
    latest.market_turnover_percentage,
    latest.market_momentum,
    latest.ingested_at as last_observed_at

from latest_daily_snapshot latest

inner join daily_statistics stats
    on latest.coin_id = stats.coin_id
    and latest.snapshot_date = stats.snapshot_date
