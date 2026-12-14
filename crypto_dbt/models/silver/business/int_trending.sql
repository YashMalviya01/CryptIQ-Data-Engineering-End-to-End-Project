with trending as (

    select *
    from {{ ref('stg_trending') }}

)

select
    *,

    case
        when trending_rank between 1 and 3 then 'Top 3'
        when trending_rank between 4 and 10 then 'Top 10'
        when trending_rank > 10 then 'Other Trending'
        else 'Unknown'
    end as trending_classification,

    case
        when price_change_percentage_24h > 0 then 'Bullish'
        when price_change_percentage_24h < 0 then 'Bearish'
        when price_change_percentage_24h = 0 then 'Neutral'
        else 'Unknown'
    end as market_momentum,

    round(
        try_divide(total_volume_usd, market_cap_usd) * 100,
        4
    ) as market_turnover_percentage

from trending
