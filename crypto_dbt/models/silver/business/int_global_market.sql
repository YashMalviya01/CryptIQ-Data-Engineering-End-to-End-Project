with global_market as (

    select *
    from {{ ref('stg_global_market') }}

)

select
    *,

    round(
        try_divide(total_volume_usd, total_market_cap_usd) * 100,
        4
    ) as global_market_turnover_percentage,

    btc_dominance + eth_dominance
        as btc_eth_combined_dominance,

    100 - btc_dominance - eth_dominance
        as other_coins_dominance,

    case
        when market_cap_change_percentage_24h_usd > 0 then 'Bullish'
        when market_cap_change_percentage_24h_usd < 0 then 'Bearish'
        when market_cap_change_percentage_24h_usd = 0 then 'Neutral'
        else 'Unknown'
    end as global_market_momentum

from global_market
