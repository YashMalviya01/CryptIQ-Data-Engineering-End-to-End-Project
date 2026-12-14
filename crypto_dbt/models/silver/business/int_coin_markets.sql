with markets as (

    select *
    from {{ ref('stg_coin_markets') }}

)

select
    *,
    high_24h_usd - low_24h_usd as price_range_24h_usd,

    round(
        try_divide(high_24h_usd - low_24h_usd, low_24h_usd) * 100,
        4
    ) as price_range_percentage_24h,

    round(
        try_divide(total_volume_usd, market_cap_usd) * 100,
        4
    ) as market_turnover_percentage,

    round(
        try_divide(circulating_supply, max_supply) * 100,
        4
    ) as supply_utilization_percentage,

    case
        when price_change_percentage_24h > 0 then 'Bullish'
        when price_change_percentage_24h < 0 then 'Bearish'
        when price_change_percentage_24h = 0 then 'Neutral'
        else 'Unknown'
    end as market_momentum

from markets
