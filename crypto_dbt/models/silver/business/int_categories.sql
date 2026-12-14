with categories as (

    select *
    from {{ ref('stg_categories') }}

)

select
    *,

    round(
        try_divide(volume_24h_usd, market_cap_usd) * 100,
        4
    ) as category_turnover_percentage,

    case
        when market_cap_change_percentage_24h >= 5 then 'Strong Growth'
        when market_cap_change_percentage_24h > 0 then 'Growth'
        when market_cap_change_percentage_24h <= -5 then 'Strong Decline'
        when market_cap_change_percentage_24h < 0 then 'Decline'
        when market_cap_change_percentage_24h = 0 then 'Stable'
        else 'Unknown'
    end as category_performance

from categories
